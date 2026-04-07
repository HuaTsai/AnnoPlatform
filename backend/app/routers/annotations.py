import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.auth.dependencies import get_current_user
from app.database import get_db
from app.models.annotation import Annotation
from app.models.user import User
from app.schemas.annotation import AnnotationCreate, AnnotationUpdate, AnnotationOut

router = APIRouter(tags=["annotations"])

@router.get("/api/frames/{frame_id}/annotations", response_model=list[AnnotationOut])
def list_annotations(frame_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.execute(select(Annotation).where(Annotation.frame_id == frame_id)).scalars().all()

@router.post("/api/frames/{frame_id}/annotations", response_model=AnnotationOut, status_code=status.HTTP_201_CREATED)
def create_annotation(frame_id: uuid.UUID, body: AnnotationCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    annotation = Annotation(
        frame_id=frame_id,
        tracking_id=body.tracking_id,
        object_class_id=body.object_class_id,
        position=body.position.model_dump(),
        dimensions=body.dimensions.model_dump(),
        rotation=body.rotation.model_dump(),
        points_count=body.points_count,
        created_by=user.id,
    )
    db.add(annotation)
    db.commit()
    db.refresh(annotation)
    return annotation

@router.patch("/api/annotations/{annotation_id}", response_model=AnnotationOut)
def update_annotation(annotation_id: uuid.UUID, body: AnnotationUpdate, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    ann = db.get(Annotation, annotation_id)
    if not ann:
        raise HTTPException(status_code=404, detail="Annotation not found")
    if body.position is not None:
        ann.position = body.position.model_dump()
    if body.dimensions is not None:
        ann.dimensions = body.dimensions.model_dump()
    if body.rotation is not None:
        ann.rotation = body.rotation.model_dump()
    if body.object_class_id is not None:
        ann.object_class_id = body.object_class_id
    if body.points_count is not None:
        ann.points_count = body.points_count
    db.commit()
    db.refresh(ann)
    return ann

@router.delete("/api/annotations/{annotation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_annotation(annotation_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    ann = db.get(Annotation, annotation_id)
    if not ann:
        raise HTTPException(status_code=404, detail="Annotation not found")
    db.delete(ann)
    db.commit()
