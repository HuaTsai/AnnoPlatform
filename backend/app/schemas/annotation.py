import uuid
from pydantic import BaseModel

class Position(BaseModel):
    x: float
    y: float
    z: float

class Dimensions(BaseModel):
    l: float
    w: float
    h: float

class Rotation(BaseModel):
    yaw: float

class AnnotationCreate(BaseModel):
    tracking_id: str
    object_class_id: str
    position: Position
    dimensions: Dimensions
    rotation: Rotation
    points_count: int = 0

class AnnotationUpdate(BaseModel):
    position: Position | None = None
    dimensions: Dimensions | None = None
    rotation: Rotation | None = None
    object_class_id: str | None = None
    points_count: int | None = None

class AnnotationOut(BaseModel):
    id: uuid.UUID
    frame_id: uuid.UUID
    tracking_id: str
    object_class_id: str
    position: Position
    dimensions: Dimensions
    rotation: Rotation
    points_count: int
    created_by: uuid.UUID
    model_config = {"from_attributes": True}
