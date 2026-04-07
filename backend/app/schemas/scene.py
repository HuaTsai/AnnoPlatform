import uuid
from pydantic import BaseModel

class SceneOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    name: str
    description: str
    frame_count: int
    uploaded_by: uuid.UUID
    model_config = {"from_attributes": True}
