import uuid
from pydantic import BaseModel

class ObjectClassDef(BaseModel):
    id: str
    name: str
    color: str

class ProjectCreate(BaseModel):
    name: str
    description: str = ""
    object_classes: list[ObjectClassDef] = []

class ProjectUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    object_classes: list[ObjectClassDef] | None = None

class ProjectOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str
    created_by: uuid.UUID
    object_classes: list[ObjectClassDef]
    model_config = {"from_attributes": True}
