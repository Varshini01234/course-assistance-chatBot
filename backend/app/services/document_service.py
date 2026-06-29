import os
import uuid
import shutil
from pathlib import Path
from sqlalchemy.orm import Session
from fastapi import HTTPException, UploadFile, status, BackgroundTasks

from app.db.models.document import Document, DocumentStatus
from app.db.models.user import User
from app.core.config import settings
from app.schemas.document import DocumentResponse, DocumentListResponse, DocumentStatusResponse
from app.utils.pdf_processor import get_page_count


class DocumentService:
    def __init__(self):
        self.upload_dir = Path(settings.UPLOAD_DIR)
        self.upload_dir.mkdir(parents=True, exist_ok=True)

    # ── Upload ────────────────────────────────────────────────────────────────
    async def upload_document(
        self,
        db: Session,
        file: UploadFile,
        user: User,
        background_tasks: BackgroundTasks,
    ) -> DocumentResponse:
        # Validate MIME / extension
        if not (file.filename or "").lower().endswith(".pdf"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only PDF files are supported",
            )

        # Read & validate size
        content = await file.read()
        max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        if len(content) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds the {settings.MAX_UPLOAD_SIZE_MB} MB limit",
            )
        if len(content) == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The uploaded file is empty",
            )

        # Basic PDF header check
        if not content.startswith(b"%PDF"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The file does not appear to be a valid PDF",
            )

        # Save to disk: uploads/{user_id}/{uuid}.pdf
        user_dir = self.upload_dir / str(user.id)
        user_dir.mkdir(parents=True, exist_ok=True)
        stored_name = f"{uuid.uuid4()}.pdf"
        file_path = user_dir / stored_name

        with open(file_path, "wb") as f:
            f.write(content)

        # Persist DB record
        document = Document(
            user_id=user.id,
            file_name=stored_name,
            original_name=file.filename,
            file_size=len(content),
            file_path=str(file_path),
            status=DocumentStatus.PENDING,
        )
        db.add(document)
        db.commit()
        db.refresh(document)

        # Kick off background processing
        background_tasks.add_task(self._process_document_metadata, document.id)

        return DocumentResponse.model_validate(document)

    # ── Background: extract metadata ──────────────────────────────────────────
    async def _process_document_metadata(self, document_id: uuid.UUID) -> None:
        """Extract page count, text, create chunks in DB, and build FAISS index."""
        from app.db.session import SessionLocal

        db = SessionLocal()
        try:
            doc = db.query(Document).filter(Document.id == document_id).first()
            if not doc:
                return

            doc.status = DocumentStatus.PROCESSING
            db.commit()

            try:
                # 1. Extract total page count
                doc.total_pages = get_page_count(doc.file_path)
                db.commit()

                # 2. Extract page-by-page text
                from app.utils.pdf_processor import extract_text_with_pages
                pages = extract_text_with_pages(doc.file_path)
                if not pages:
                    raise ValueError("No readable text could be extracted from this PDF.")

                # 3. Split text by page preserving page numbers
                from langchain_text_splitters import RecursiveCharacterTextSplitter
                from langchain_community.vectorstores import FAISS
                from langchain_openai import OpenAIEmbeddings
                from langchain_core.documents import Document as LCDocument
                from app.db.models.document import DocumentChunk

                # Delete existing chunks if any to prevent duplicate insertion
                db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).delete()
                db.commit()

                splitter = RecursiveCharacterTextSplitter(
                    chunk_size=settings.CHUNK_SIZE,
                    chunk_overlap=settings.CHUNK_OVERLAP,
                )

                chunks_to_create = []
                lc_docs = []
                chunk_index = 0

                for page_num, text in pages:
                    split_texts = splitter.split_text(text)
                    for text_part in split_texts:
                        text_part = text_part.strip()
                        if not text_part:
                            continue

                        # DB object
                        chunks_to_create.append(
                            DocumentChunk(
                                document_id=doc.id,
                                chunk_index=chunk_index,
                                content=text_part,
                                page_number=page_num,
                            )
                        )

                        # LangChain Document
                        lc_docs.append(
                            LCDocument(
                                page_content=text_part,
                                metadata={
                                    "document_id": str(doc.id),
                                    "page_number": page_num,
                                    "chunk_index": chunk_index,
                                }
                            )
                        )
                        chunk_index += 1

                if not chunks_to_create:
                    raise ValueError("Document was read, but no chunks were produced.")

                # Save chunks to DB
                db.add_all(chunks_to_create)
                db.commit()

                # 4. Generate FAISS Index
                embeddings = OpenAIEmbeddings(
                    openai_api_key=settings.OPENAI_API_KEY,
                    model=settings.EMBEDDING_MODEL,
                )
                vector_store = FAISS.from_documents(lc_docs, embeddings)

                # Save FAISS Index to disk using absolute path resolution
                index_dir = Path(settings.FAISS_INDEX_DIR).resolve() / str(doc.id)
                index_dir.mkdir(parents=True, exist_ok=True)
                vector_store.save_local(str(index_dir))

                # 5. Pre-generate Document Summary
                try:
                    from app.services.summary_service import summary_service
                    await summary_service.generate_and_save_summary(db, doc.id)
                except Exception as sum_exc:
                    print(f"[document_service] Warning: Summary pre-generation failed for {doc.id}: {sum_exc}")
                    db.rollback()

                # Update document path & status
                doc.faiss_index_path = str(index_dir)
                doc.status = DocumentStatus.READY
                db.commit()

            except Exception as exc:
                print(f"[document_service] Failed to process {document_id}: {exc}")
                import traceback
                traceback.print_exc()
                doc.status = DocumentStatus.FAILED
                db.commit()

        finally:
            db.close()

    # ── List ──────────────────────────────────────────────────────────────────
    def get_documents(self, db: Session, user: User) -> DocumentListResponse:
        docs = (
            db.query(Document)
            .filter(Document.user_id == user.id)
            .order_by(Document.created_at.desc())
            .all()
        )
        return DocumentListResponse(
            documents=[DocumentResponse.model_validate(d) for d in docs],
            total=len(docs),
        )

    # ── Get one ───────────────────────────────────────────────────────────────
    def get_document(self, db: Session, document_id: uuid.UUID, user: User) -> Document:
        doc = (
            db.query(Document)
            .filter(Document.id == document_id, Document.user_id == user.id)
            .first()
        )
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
        return doc

    # ── Delete ────────────────────────────────────────────────────────────────
    def delete_document(self, db: Session, document_id: uuid.UUID, user: User) -> None:
        doc = self.get_document(db, document_id, user)

        # Remove file from disk
        try:
            if os.path.exists(doc.file_path):
                os.remove(doc.file_path)
        except Exception as exc:
            print(f"[document_service] Could not remove file: {exc}")

        # Remove FAISS index directory if it exists using dynamic absolute path resolution
        index_dir = Path(settings.FAISS_INDEX_DIR).resolve() / str(doc.id)
        if index_dir.exists():
            try:
                shutil.rmtree(index_dir)
            except Exception as exc:
                print(f"[document_service] Could not remove FAISS index: {exc}")

        # Invalidate FAISS index cache
        try:
            from app.services.rag_service import rag_service
            rag_service.invalidate_cache(document_id)
        except Exception as exc:
            print(f"[document_service] Could not invalidate FAISS cache: {exc}")

        db.delete(doc)
        db.commit()


document_service = DocumentService()
