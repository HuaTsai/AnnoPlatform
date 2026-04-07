import uuid
from typing import Optional
from pydantic import BaseModel

class TaskOut(BaseModel):
    id: uuid.UUID
    scene_id: uuid.UUID
    status: str
    assigned_to: Optional[uuid.UUID]
    model_config = {"from_attributes": True}
