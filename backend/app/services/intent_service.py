"""
Intent Classification Service
Classifies user queries to route them to the correct prompt template.
Uses fast regex for greetings, keyword matching for other intents.
No LLM call required for classification.
"""
import re
from enum import Enum
from typing import List


class QueryIntent(str, Enum):
    GREETING      = "greeting"
    DOCUMENT      = "document_question"
    CLARIFICATION = "clarification"
    META          = "meta_document_info"
    OFF_TOPIC     = "off_topic"
    LEARNING      = "learning_request"


# ── Pattern sets ──────────────────────────────────────────────────────────────

GREETING_PATTERNS = [
    r"^(hi|hello|hey|howdy|greetings|hiya|yo)\b",
    r"^good\s+(morning|afternoon|evening|day|night)\b",
    r"^how\s+are\s+you\b",
    r"^what'?s\s+up\b",
    r"^sup\b",
    r"^nice\s+to\s+(meet|see)\s+you\b",
    r"^(thanks?|thank\s+you|thx|ty)\b",
    r"^(bye|goodbye|see\s+you|cya)\b",
    r"^(ok|okay|cool|got\s+it|great|sounds\s+good)\b",
]

LEARNING_KEYWORDS = [
    "quiz me", "test me", "quiz question", "flashcard", "flash card",
    "make questions", "create questions", "practice question",
    "give me a quiz", "exam question", "study question",
    "quiz on", "test on", "generate quiz",
]

CLARIFICATION_KEYWORDS = [
    "explain that", "explain more", "tell me more",
    "what do you mean", "can you elaborate", "elaborate",
    "more detail", "more details", "expand on",
    "could you clarify", "clarify", "i don't understand",
    "what did you mean", "go deeper", "deeper dive",
    "what was that", "say that again", "repeat that",
]

META_KEYWORDS = [
    "how many pages", "what document", "file name", "how large",
    "document size", "what file", "how big is", "page count",
    "total pages", "document name", "what pdf",
]

OFF_TOPIC_PATTERNS = [
    r"\b(weather|forecast|temperature)\b",
    r"\b(president|prime minister|politics|election)\b",
    r"\b(stock|crypto|bitcoin|price of)\b",
    r"\b(recipe|cook|food|restaurant)\b",
    r"\b(sports|game|score|match result)\b",
    r"\b(movie|tv show|celebrity|actor|actress)\b",
]


def classify_intent(query: str, session_history: List = None) -> QueryIntent:
    """
    Classify the user's query intent without calling an LLM.
    Returns a QueryIntent enum value.
    """
    q = query.strip().lower()

    # 1. Greetings — fast regex (most common first)
    for pattern in GREETING_PATTERNS:
        if re.match(pattern, q, re.IGNORECASE):
            return QueryIntent.GREETING

    # Short queries that aren't document questions
    if len(q.split()) <= 3 and "?" not in q and not any(kw in q for kw in ["what", "how", "why", "when", "who", "explain", "define", "summarize"]):
        # Could be a greeting or acknowledgment
        if re.match(r"^(yes|no|maybe|sure|alright|fine|perfect|excellent|nice|good)\b", q, re.IGNORECASE):
            return QueryIntent.GREETING

    # 2. Learning requests
    for kw in LEARNING_KEYWORDS:
        if kw in q:
            return QueryIntent.LEARNING

    # 3. Clarification (references previous turn)
    for kw in CLARIFICATION_KEYWORDS:
        if kw in q:
            return QueryIntent.CLARIFICATION

    # 4. Meta document info
    for kw in META_KEYWORDS:
        if kw in q:
            return QueryIntent.META

    # 5. Off-topic patterns (only if clearly unrelated)
    off_topic_matches = sum(1 for p in OFF_TOPIC_PATTERNS if re.search(p, q, re.IGNORECASE))
    if off_topic_matches >= 2:
        return QueryIntent.OFF_TOPIC

    # 6. Default: treat as document question
    return QueryIntent.DOCUMENT


def get_intent_config(intent: QueryIntent) -> dict:
    """
    Returns model config (temperature, max_tokens) for each intent type.
    """
    configs = {
        QueryIntent.GREETING: {
            "temperature": 0.9,
            "max_tokens": 200,
            "use_rag": False,
        },
        QueryIntent.DOCUMENT: {
            "temperature": 0.1,
            "max_tokens": 1000,
            "use_rag": True,
        },
        QueryIntent.CLARIFICATION: {
            "temperature": 0.3,
            "max_tokens": 700,
            "use_rag": False,
        },
        QueryIntent.META: {
            "temperature": 0.1,
            "max_tokens": 200,
            "use_rag": False,
        },
        QueryIntent.OFF_TOPIC: {
            "temperature": 0.5,
            "max_tokens": 150,
            "use_rag": False,
        },
        QueryIntent.LEARNING: {
            "temperature": 0.5,
            "max_tokens": 1500,
            "use_rag": True,
        },
    }
    return configs.get(intent, configs[QueryIntent.DOCUMENT])
