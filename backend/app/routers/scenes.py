import os
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.auth.dependencies import require_role
from app.config import settings
from app.database import get_db
from app.models.frame import Frame
from app.models.scene import Scene
from app.models.task import Task
from app.models.user import User, UserRole
from app.schemas.scene import SceneOut

router = APIRouter(tags=["scenes"])

@router.post("/api/projects/{project_id}/scenes", response_model=SceneOut, status_code=status.HTTP_201_CREATED)
async def upload_scene(
    project_id: uuid.UUID,
    name: str = Form(...),
    description: str = Form(""),
    pcd_files: list[UploadFile] = File(...),
    image_files: list[UploadFile] = File(default=[]),
    db: Session = Depends(get_db),
    user: User = Depends(require_role(UserRole.admin, UserRole.developer)),
):
    scene = Scene(project_id=project_id, name=name, description=description, frame_count=len(pcd_files), uploaded_by=user.id)
    db.add(scene)
    db.flush()

    scene_dir = os.path.join(settings.storage_path, "projects", str(project_id), str(scene.id))
    pcds_dir = os.path.join(scene_dir, "pcds")
    images_dir = os.path.join(scene_dir, "images")
    os.makedirs(pcds_dir, exist_ok=True)
    os.makedirs(images_dir, exist_ok=True)

    sorted_pcds = sorted(pcd_files, key=lambda f: f.filename)
    for idx, pcd_file in enumerate(sorted_pcds):
        filename = pcd_file.filename
        pcd_path = os.path.join(pcds_dir, filename)
        content = await pcd_file.read()
        with open(pcd_path, "wb") as f:
            f.write(content)

        frame_num = f"{idx:03d}"
        matched_images = []
        for img_file in image_files:
            if frame_num in img_file.filename:
                img_path = os.path.join(images_dir, img_file.filename)
                img_content = await img_file.read()
                with open(img_path, "wb") as f:
                    f.write(img_content)
                matched_images.append(f"images/{img_file.filename}")

        frame = Frame(scene_id=scene.id, frame_index=idx, pcd_file_path=f"pcds/{filename}", image_file_paths=matched_images)
        db.add(frame)

    task = Task(scene_id=scene.id)
    db.add(task)
    db.commit()
    db.refresh(scene)
    return scene

@router.get("/api/projects/{project_id}/scenes", response_model=list[SceneOut])
def list_scenes(project_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(require_role(UserRole.admin, UserRole.developer))):
    return db.execute(select(Scene).where(Scene.project_id == project_id)).scalars().all()

@router.get("/api/scenes/{scene_id}", response_model=SceneOut)
def get_scene(scene_id: uuid.UUID, db: Session = Depends(get_db), _=Depends(require_role(UserRole.admin, UserRole.developer, UserRole.annotator))):
    scene = db.get(Scene, scene_id)
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found")
    return scene

@router.delete("/api/scenes/{scene_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scene(scene_id: uuid.UUID, db: Session = Depends(get_db), _=Depends(require_role(UserRole.admin, UserRole.developer))):
    scene = db.get(Scene, scene_id)
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found")
    db.delete(scene)
    db.commit()
