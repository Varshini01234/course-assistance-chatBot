from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Optional


class SummaryResponse(BaseModel):
    id: UUID
    document_id: UUID
    overview: Optional[str] = None
    key_concepts: Optional[str] = None
    important_topics: Optional[str] = None
    main_takeaways: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
