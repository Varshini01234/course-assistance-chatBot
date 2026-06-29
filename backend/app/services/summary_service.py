import json
import uuid
from sqlalchemy.orm import Session
from openai import AsyncOpenAI

from app.core.config import settings
from app.db.models.document import DocumentChunk, Document
from app.db.models.summary import DocumentSummary

class SummaryService:
    async def generate_and_save_summary(self, db: Session, document_id: uuid.UUID) -> DocumentSummary:
        """
        Gathers document text chunks, calls OpenAI to generate structured summary metrics,
        and saves/updates the DocumentSummary database record.
        """
        doc = db.query(Document).filter(Document.id == document_id).first()
        if not doc:
            raise ValueError("Document not found")

        # Fetch all chunks ordered by index
        chunks = (
            db.query(DocumentChunk)
            .filter(DocumentChunk.document_id == document_id)
            .order_by(DocumentChunk.chunk_index)
            .all()
        )

        if not chunks:
            raise ValueError("No text chunks found for this document. Verify parsing completed successfully.")

        # Concatenate text up to context limits
        full_text = "\n".join([c.content for c in chunks])
        text_preview = full_text[:200000]  # Safe token budget limit

        client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        prompt = f"""You are an expert academic tutor. Generate a highly detailed, professional, and comprehensive study guide summary for the following course material.
You MUST respond with a valid JSON object containing exactly the following keys:
1. "overview": A concise paragraph giving a high-level summary of the document's main subjects and intent.
2. "key_concepts": A detailed, bulleted markdown list of the core concepts, theories, or formulas introduced.
3. "important_topics": A detailed list of key sections/topics covered, including definitions and explanations.
4. "main_takeaways": A bulleted markdown list of main conclusions, lessons, or action items.

Course Material:
{text_preview}
"""

        try:
            response = await client.chat.completions.create(
                model=settings.CHAT_MODEL,
                messages=[
                    {"role": "system", "content": "You are a helpful study notes generator that only outputs JSON."},
                    {"role": "user", "content": prompt}
                ],
                response_format={"type": "json_object"},
                temperature=0.3
            )
            
            summary_json = json.loads(response.choices[0].message.content)
            
            overview = summary_json.get("overview", "")
            if not isinstance(overview, str):
                overview = str(overview)

            key_concepts = summary_json.get("key_concepts", "")
            if isinstance(key_concepts, list):
                key_concepts = "\n".join([f"- {item}" for item in key_concepts])
            elif not isinstance(key_concepts, str):
                key_concepts = str(key_concepts)

            important_topics = summary_json.get("important_topics", "")
            if isinstance(important_topics, dict):
                lines = []
                for k, v in important_topics.items():
                    if isinstance(v, dict):
                        lines.append(f"### {k}")
                        for subk, subv in v.items():
                            lines.append(f"- **{subk}**: {subv}")
                    elif isinstance(v, list):
                        lines.append(f"### {k}")
                        for item in v:
                            lines.append(f"- {item}")
                    else:
                        lines.append(f"- **{k}**: {v}")
                important_topics = "\n".join(lines)
            elif isinstance(important_topics, list):
                important_topics = "\n".join([f"- {item}" for item in important_topics])
            elif not isinstance(important_topics, str):
                important_topics = str(important_topics)

            main_takeaways = summary_json.get("main_takeaways", "")
            if isinstance(main_takeaways, list):
                main_takeaways = "\n".join([f"- {item}" for item in main_takeaways])
            elif not isinstance(main_takeaways, str):
                main_takeaways = str(main_takeaways)
            
        except Exception as exc:
            print(f"[summary_service] OpenAI chat completion or JSON parsing failed: {exc}")
            raise RuntimeError(f"Failed to generate summary: {str(exc)}")

        # Check if summary already exists for this document
        summary = db.query(DocumentSummary).filter(DocumentSummary.document_id == document_id).first()
        
        if summary:
            summary.overview = overview
            summary.key_concepts = key_concepts
            summary.important_topics = important_topics
            summary.main_takeaways = main_takeaways
        else:
            summary = DocumentSummary(
                document_id=document_id,
                overview=overview,
                key_concepts=key_concepts,
                important_topics=important_topics,
                main_takeaways=main_takeaways
            )
            db.add(summary)

        db.commit()
        db.refresh(summary)
        return summary

summary_service = SummaryService()
