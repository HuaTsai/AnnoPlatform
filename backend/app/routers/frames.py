import os
import uuid
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.auth.dependencies import get_current_user
from app.config import settings
from app.database import get_db
from app.models.frame import Frame
from app.models.scene import Scene
from app.models.user import User
from app.schemas.frame import FrameOut

router = APIRouter(tags=["frames"])

@router.get("/api/scenes/{scene_id}/frames", response_model=list[FrameOut])
def list_frames(scene_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.execute(select(Frame).where(Frame.scene_id == scene_id).order_by(Frame.frame_index)).scalars().all()

@router.get("/api/frames/{frame_id}/pcd")
def get_pcd(frame_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    frame = db.get(Frame, frame_id)
    if not frame:
        raise HTTPException(status_code=404, detail="Frame not found")
    scene = db.get(Scene, frame.scene_id)
    file_path = os.path.join(settings.storage_path, "projects", str(scene.project_id), str(scene.id), frame.pcd_file_path)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="PCD file not found")
    return FileResponse(file_path, media_type="application/octet-stream")

@router.get("/api/frames/{frame_id}/images")
def get_images(frame_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    frame = db.get(Frame, frame_id)
    if not frame:
        raise HTTPException(status_code=404, detail="Frame not found")
    return frame.image_file_paths

@router.get("/api/frames/{frame_id}/image/{image_index}")
def get_image(frame_id: uuid.UUID, image_index: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    frame = db.get(Frame, frame_id)
    if not frame:
        raise HTTPException(status_code=404, detail="Frame not found")
    if image_index >= len(frame.image_file_paths):
        raise HTTPException(status_code=404, detail="Image not found")
    scene = db.get(Scene, frame.scene_id)
    file_path = os.path.join(
        settings.storage_path, "projects", str(scene.project_id), str(scene.id), frame.image_file_paths[image_index]
    )
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Image file not found")
    return FileResponse(file_path)
