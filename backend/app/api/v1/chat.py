"""
Chat API — Phase 2 & 3 Upgrades
Includes Intent Routing, Sliding Window Memory, Custom Prompts, Suggestions and Debugging Panel.
"""
import uuid
import json
import asyncio
from typing import List, Optional, Any
from fastapi import APIRouter, Depends, HTTPException, status, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from openai import AsyncOpenAI

from app.db.session import get_db, SessionLocal
from app.core.dependencies import get_current_user
from app.db.models.chat import ChatSession, Message, MessageRole
from app.db.models.document import Document, DocumentStatus
from app.schemas.chat import (
    ChatSessionCreate,
    ChatSessionResponse,
    ChatSessionListItem,
    MessageCreate,
)
from app.core.config import settings
from app.services.rag_service import rag_service
from app.services.intent_service import classify_intent, get_intent_config, QueryIntent
from app.core.limiter import limiter

router = APIRouter(prefix="/chat", tags=["Chat"])

# In-memory store for RAG debug information (development mode only)
DEBUG_CACHE = {}


async def generate_follow_up_questions(client: AsyncOpenAI, context: str, answer: str, doc_name: str) -> List[str]:
    """Use LLM to generate 3 relevant student follow-up questions in JSON format."""
    prompt = (
        f"You are helping a student learn from their course material '{doc_name}'.\n"
        f"Based on the assistant's response: '{answer}'\n"
        f"And the document context: '{context[:1000]}'\n\n"
        "Generate exactly 3 short, relevant follow-up questions the student might ask next to keep learning.\n"
        "Return the output as a JSON object with a single key 'questions' containing a list of 3 strings.\n"
        "Example output:\n"
        '{"questions": ["What are the main causes?", "Can you explain the second step in more detail?", "How does this apply to real-world scenarios?"]}'
    )
    try:
        response = await client.chat.completions.create(
            model=settings.CHAT_MODEL,
            messages=[{"role": "user", "content": prompt}],
            response_format={"type": "json_object"},
            temperature=0.7,
            max_tokens=200,
        )
        content = response.choices[0].message.content
        data = json.loads(content)
        return data.get("questions", [])[:3]
    except Exception as e:
        print(f"[chat_api] Error generating suggestions: {e}")
        return []


async def _stream_response_generator(
    target_session_id: uuid.UUID,
    target_document_id: uuid.UUID,
    user_query: str,
    intent_val: str,
    request: Request,
):
    """
    Core generator function for yielding SSE events:
    1. start: intent notification
    2. sources: retrieved context citations
    3. text: streamed completion tokens
    4. done: completion event with message metadata
    5. suggestions: follow-up question chips
    6. debug: dev panel diagnostic data
    """
    db_session = SessionLocal()
    try:
        intent = QueryIntent(intent_val)
        # Yield start event
        yield f"data: {json.dumps({'type': 'start', 'session_id': str(target_session_id), 'intent': intent.value})}\n\n"

        intent_config = get_intent_config(intent)
        use_rag = intent_config["use_rag"]
        temperature = intent_config["temperature"]
        max_tokens = intent_config["max_tokens"]

        # Get relevant chunks if RAG is needed
        chunks = []
        sources = []
        if use_rag:
            try:
                chunks = rag_service.get_relevant_chunks(db_session, target_document_id, user_query)
            except Exception as e:
                print(f"[chat_api] RAG context lookup failed: {e}")
                chunks = []
            
            sources = [
                {
                    "page_number": c["page_number"],
                    "chunk_index": c["chunk_index"],
                    "content_preview": c["content"][:300],
                }
                for c in chunks
            ]

        # Yield sources event (always, even if empty, for citation interface state)
        yield f"data: {json.dumps({'type': 'sources', 'sources': sources})}\n\n"

        # Get document info
        doc = db_session.query(Document).filter(Document.id == target_document_id).first()
        doc_name = doc.original_name if doc else "Document"
        total_pages = doc.total_pages if doc else 0

        # Construct prompt
        if chunks:
            context_text = "\n\n".join([
                f"--- [Page {c['page_number']}] ---\n{c['content']}"
                for c in chunks
            ])
        else:
            context_text = "No relevant context found in this document."

        # Construct system message based on intent
        if intent == QueryIntent.GREETING:
            system_msg = (
                "You are a warm, friendly AI Course Assistant. Respond naturally and conversationally. "
                "Keep it brief and friendly. Do not refer to document content unless asked."
            )
        elif intent == QueryIntent.OFF_TOPIC:
            system_msg = (
                f"You are an AI focused ONLY on helping with the course materials for '{doc_name}'. "
                "The user asked something unrelated to their document. "
                "Respond warmly but redirect: acknowledge their question briefly, "
                "then offer to help with the document content instead. Keep it under 2 sentences."
            )
        elif intent == QueryIntent.META:
            system_msg = (
                f"You are helping the user with the document '{doc_name}' which has {total_pages} pages. "
                "Provide metadata or overview information directly based on these details. "
                "Keep it helpful, clear, and concise."
            )
        elif intent == QueryIntent.CLARIFICATION:
            system_msg = (
                "You are an expert AI Course Material Assistant. The user is asking for clarification. "
                "Elaborate on your previous response naturally, maintaining continuity in the context of "
                "the conversation history."
            )
        elif intent == QueryIntent.LEARNING:
            system_msg = (
                f"You are an expert AI Course Material Assistant. Generate educational study aids like "
                f"quiz questions, flashcards, or practice questions based on the retrieved context below "
                f"from the document '{doc_name}'.\n\n"
                f"Context:\n{context_text}"
            )
        else:  # QueryIntent.DOCUMENT
            system_msg = (
                f"You are an expert AI Course Material Assistant helping a student study '{doc_name}'.\n\n"
                "Your job is to answer the student's question using the retrieved document excerpts below.\n\n"
                "## Instructions\n"
                "- Answer clearly and helpfully using the context provided.\n"
                "- Cite the page number(s) inline when referencing specific content, e.g. (Page 3).\n"
                "- If the context contains partial or related information, use it to give the best possible answer.\n"
                "- Only say you cannot find information if the context is completely unrelated to the question.\n"
                "- Do NOT refuse to answer if the context is relevant, even if it does not explicitly state the answer.\n"
                "- Keep your answers focused, well-structured, and student-friendly.\n\n"
                f"--- Retrieved Context from '{doc_name}' ---\n{context_text}\n--- End of Context ---"
            )

        # Retrieve session dialogue history (up to last 12 messages for context)
        history = (
            db_session.query(Message)
            .filter(Message.session_id == target_session_id)
            .order_by(Message.created_at.asc())
            .all()
        )

        # Sliding window: last 12 messages including the current user query
        windowed_history = history[-12:] if len(history) > 12 else history

        messages_payload = [{"role": "system", "content": system_msg}]
        for msg in windowed_history:
            messages_payload.append({
                "role": msg.role.value,
                "content": msg.content
            })

        # Stream completion from OpenAI
        client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        response_stream = await client.chat.completions.create(
            model=settings.CHAT_MODEL,
            messages=messages_payload,
            stream=True,
            temperature=temperature,
            max_tokens=max_tokens,
            stream_options={"include_usage": True}
        )

        full_response_text = ""
        prompt_tokens = 0
        completion_tokens = 0
        total_tokens = 0

        async for chunk in response_stream:
            if await request.is_disconnected():
                print("[chat_api] Client disconnected, aborting stream.")
                break

            if hasattr(chunk, "usage") and chunk.usage is not None:
                prompt_tokens = chunk.usage.prompt_tokens
                completion_tokens = chunk.usage.completion_tokens
                total_tokens = chunk.usage.total_tokens

            if chunk.choices:
                delta = chunk.choices[0].delta.content or ""
                if delta:
                    full_response_text += delta
                    yield f"data: {json.dumps({'type': 'text', 'delta': delta})}\n\n"

        # Save assistant response in the database
        assistant_msg = Message(
            session_id=target_session_id,
            role=MessageRole.ASSISTANT,
            content=full_response_text,
            sources=sources,
        )
        db_session.add(assistant_msg)
        db_session.commit()
        db_session.refresh(assistant_msg)

        # Yield done event
        yield f"data: {json.dumps({'type': 'done', 'message_id': str(assistant_msg.id)})}\n\n"

        # Generate follow-up suggestions if intent is DOCUMENT or LEARNING
        suggestions = []
        if intent in [QueryIntent.DOCUMENT, QueryIntent.LEARNING] and full_response_text:
            try:
                suggestions = await generate_follow_up_questions(
                    client=client,
                    context=context_text,
                    answer=full_response_text,
                    doc_name=doc_name
                )
            except Exception as sug_err:
                print(f"[chat_api] Failed to generate follow-up suggestions: {sug_err}")

        if suggestions:
            yield f"data: {json.dumps({'type': 'suggestions', 'questions': suggestions})}\n\n"

        # Save debug information in memory
        debug_info = {
            "retrieved_chunks": [
                {
                    "content": c["content"],
                    "score": c.get("score", 0.0),
                    "page_number": c["page_number"],
                    "chunk_index": c["chunk_index"],
                }
                for c in chunks
            ],
            "context_sent": context_text,
            "final_prompt": messages_payload,
            "model_used": settings.CHAT_MODEL,
            "temperature": temperature,
            "token_usage": {
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "total_tokens": total_tokens,
            }
        }
        DEBUG_CACHE[assistant_msg.id] = debug_info

        # Yield debug event
        yield f"data: {json.dumps({'type': 'debug', 'debug': debug_info})}\n\n"

    except Exception as e:
        print(f"[chat_api] Streaming error occurred: {e}")
        import traceback
        traceback.print_exc()
        yield f"data: {json.dumps({'type': 'error', 'detail': str(e)})}\n\n"
    finally:
        db_session.close()


@router.get("/sessions", response_model=List[ChatSessionListItem])
def list_sessions(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    offset = (page - 1) * limit
    sessions = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == current_user.id)
        .order_by(ChatSession.updated_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    result = []
    for s in sessions:
        count = db.query(Message).filter(Message.session_id == s.id).count()
        item = ChatSessionListItem.model_validate(s)
        item.message_count = count
        result.append(item)
    return result


@router.post("/sessions", response_model=ChatSessionResponse, status_code=201)
def create_session(
    data: ChatSessionCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    doc = (
        db.query(Document)
        .filter(Document.id == data.document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    if doc.status != DocumentStatus.READY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Document is not yet processed. Please wait.",
        )

    session = ChatSession(
        user_id=current_user.id,
        document_id=data.document_id,
        title=data.title,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return ChatSessionResponse.model_validate(session)


@router.get("/sessions/{session_id}", response_model=ChatSessionResponse)
def get_session(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    session = (
        db.query(ChatSession)
        .filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat session not found")
    
    response = ChatSessionResponse.model_validate(session)
    for msg in response.messages:
        if msg.id in DEBUG_CACHE:
            msg.debug_extra = DEBUG_CACHE[msg.id]
    return response


@router.delete("/sessions/{session_id}", status_code=204)
def delete_session(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    session = (
        db.query(ChatSession)
        .filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat session not found")
    db.delete(session)
    db.commit()


@router.post("/sessions/{session_id}/messages")
@limiter.limit("30/minute")
async def send_message(
    session_id: uuid.UUID,
    data: MessageCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    SSE streaming RAG response with query intent routing and auto-title generation.
    """
    # Verify session ownership
    session = (
        db.query(ChatSession)
        .filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat session not found")

    # Input validation and sanitization guard
    content_stripped = data.content.strip() if data.content else ""
    if not content_stripped:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message content cannot be empty"
        )
    if len(content_stripped) > 2000:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message content exceeds maximum length of 2000 characters"
        )

    # Basic prompt injection mitigation (sanitize patterns)
    sanitized_content = content_stripped
    injection_patterns = ["[INST]", "[/INST]", "<<SYS>>", "<</SYS>>", "<|system|>", "<|user|>", "<|assistant|>"]
    for pattern in injection_patterns:
        if pattern in sanitized_content:
            sanitized_content = sanitized_content.replace(pattern, "")
    
    data.content = sanitized_content.strip()

    target_session_id = session.id
    target_document_id = session.document_id

    # Retrieve history for intent classification
    history_for_classification = (
        db.query(Message)
        .filter(Message.session_id == target_session_id)
        .order_by(Message.created_at.asc())
        .all()
    )

    # Classify query intent
    intent = classify_intent(data.content, history_for_classification)

    # Count existing messages for title auto-generation
    msg_count = len(history_for_classification)

    # Update session title if this is the first user query
    if msg_count == 0:
        session.title = data.content.strip()[:80]
        db.add(session)

    # 1. Save User message to DB immediately
    user_msg = Message(
        session_id=target_session_id,
        role=MessageRole.USER,
        content=data.content,
        intent=intent.value,
    )
    db.add(user_msg)
    db.commit()

    return StreamingResponse(
        _stream_response_generator(
            target_session_id=target_session_id,
            target_document_id=target_document_id,
            user_query=data.content,
            intent_val=intent.value,
            request=request,
        ),
        media_type="text/event-stream"
    )


@router.post("/sessions/{session_id}/regenerate")
@limiter.limit("30/minute")
async def regenerate_response(
    session_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Re-run the last user query and stream a new SSE response.
    Deletes the last assistant response first.
    """
    session = (
        db.query(ChatSession)
        .filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat session not found")

    messages = (
        db.query(Message)
        .filter(Message.session_id == session.id)
        .order_by(Message.created_at.asc())
        .all()
    )

    if not messages:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No messages to regenerate")

    last_msg = messages[-1]
    user_content = None
    last_user_msg = None

    if last_msg.role == MessageRole.ASSISTANT:
        # Delete last assistant message
        db.delete(last_msg)
        db.commit()
        
        remaining_messages = messages[:-1]
        if not remaining_messages:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No user message found to regenerate")
        last_user_msg = remaining_messages[-1]
        if last_user_msg.role == MessageRole.USER:
            user_content = last_user_msg.content
            intent_val = last_user_msg.intent
        else:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Last message sequence is invalid")
    elif last_msg.role == MessageRole.USER:
        last_user_msg = last_msg
        user_content = last_msg.content
        intent_val = last_msg.intent
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid message role")

    # If the user message doesn't have an intent stored, classify and save it
    if not intent_val:
        # Get history before this user message for context
        history_before = (
            db.query(Message)
            .filter(Message.session_id == session.id, Message.created_at < last_user_msg.created_at)
            .order_by(Message.created_at.asc())
            .all()
        )
        intent_enum = classify_intent(user_content, history_before)
        intent_val = intent_enum.value
        last_user_msg.intent = intent_val
        db.add(last_user_msg)
        db.commit()

    return StreamingResponse(
        _stream_response_generator(
            target_session_id=session.id,
            target_document_id=session.document_id,
            user_query=user_content,
            intent_val=intent_val,
            request=request,
        ),
        media_type="text/event-stream"
    )


@router.get("/sessions/{session_id}/suggestions")
async def get_suggestions(
    session_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Get 3 suggested next questions based on current chat context.
    """
    session = (
        db.query(ChatSession)
        .filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat session not found")

    messages = (
        db.query(Message)
        .filter(Message.session_id == session.id)
        .order_by(Message.created_at.desc())
        .limit(2)
        .all()
    )
    if not messages:
        return {"questions": []}

    assistant_text = ""
    for msg in messages:
        if msg.role == MessageRole.ASSISTANT:
            assistant_text = msg.content
            break
            
    doc = db.query(Document).filter(Document.id == session.document_id).first()
    doc_name = doc.original_name if doc else "Document"

    client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    questions = await generate_follow_up_questions(
        client=client,
        context="",
        answer=assistant_text,
        doc_name=doc_name,
    )
    return {"questions": questions}
