import uuid
from pydantic import BaseModel

class FrameOut(BaseModel):
    id: uuid.UUID
    scene_id: uuid.UUID
    frame_index: int
    pcd_file_path: str
    image_file_paths: list[str]
    model_config = {"from_attributes": True}
