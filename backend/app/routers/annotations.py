import json as json_lib
import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.auth.dependencies import get_current_user
from app.config import settings
from app.database import get_db
from app.models.annotation import Annotation
from app.models.frame import Frame
from app.models.scene import Scene
from app.models.user import User
from app.schemas.annotation import AnnotationCreate, AnnotationUpdate, AnnotationOut
from app.services.export import build_export_json
from app.services.interpolation import interpolate_keyframes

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


class InterpolateRequest(BaseModel):
    tracking_id: str
    start_frame_index: int
    end_frame_index: int

@router.post("/api/scenes/{scene_id}/interpolate", response_model=list[AnnotationOut])
def interpolate(scene_id: uuid.UUID, body: InterpolateRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    frames = db.execute(select(Frame).where(Frame.scene_id == scene_id).order_by(Frame.frame_index)).scalars().all()
    frame_by_index = {f.frame_index: f for f in frames}

    start_frame = frame_by_index.get(body.start_frame_index)
    end_frame = frame_by_index.get(body.end_frame_index)
    if not start_frame or not end_frame:
        raise HTTPException(status_code=404, detail="Frame not found")

    start_ann = db.execute(select(Annotation).where(Annotation.frame_id == start_frame.id, Annotation.tracking_id == body.tracking_id)).scalar_one_or_none()
    end_ann = db.execute(select(Annotation).where(Annotation.frame_id == end_frame.id, Annotation.tracking_id == body.tracking_id)).scalar_one_or_none()
    if not start_ann or not end_ann:
        raise HTTPException(status_code=404, detail="Keyframe annotations not found")

    interpolated = interpolate_keyframes(
        kf_start={"position": start_ann.position, "dimensions": start_ann.dimensions, "rotation": start_ann.rotation},
        kf_end={"position": end_ann.position, "dimensions": end_ann.dimensions, "rotation": end_ann.rotation},
        start_index=body.start_frame_index,
        end_index=body.end_frame_index,
    )

    created = []
    for item in interpolated:
        frame = frame_by_index.get(item["frame_offset"])
        if not frame:
            continue
        existing = db.execute(select(Annotation).where(Annotation.frame_id == frame.id, Annotation.tracking_id == body.tracking_id)).scalar_one_or_none()
        if existing:
            db.delete(existing)
        ann = Annotation(
            frame_id=frame.id, tracking_id=body.tracking_id, object_class_id=start_ann.object_class_id,
            position=item["position"], dimensions=item["dimensions"], rotation=item["rotation"],
            points_count=0, created_by=user.id,
        )
        db.add(ann)
        created.append(ann)

    db.commit()
    for ann in created:
        db.refresh(ann)
    return created


@router.get("/api/scenes/{scene_id}/export")
def export_scene(scene_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    scene = db.get(Scene, scene_id)
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found")
    data = build_export_json(scene_id, db)

    # Also save to storage
    scene_dir = os.path.join(settings.storage_path, "projects", str(scene.project_id), str(scene.id))
    os.makedirs(scene_dir, exist_ok=True)
    with open(os.path.join(scene_dir, "annotations.json"), "w") as f:
        json_lib.dump(data, f, indent=2, ensure_ascii=False)

    return JSONResponse(content=data)
