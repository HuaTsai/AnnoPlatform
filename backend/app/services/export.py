import uuid
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.annotation import Annotation
from app.models.frame import Frame
from app.models.project import Project
from app.models.scene import Scene

def build_export_json(scene_id: uuid.UUID, db: Session) -> dict:
    scene = db.get(Scene, scene_id)
    project = db.get(Project, scene.project_id)
    frames = db.execute(select(Frame).where(Frame.scene_id == scene_id).order_by(Frame.frame_index)).scalars().all()

    frames_data = []
    for frame in frames:
        annotations = db.execute(select(Annotation).where(Annotation.frame_id == frame.id)).scalars().all()
        frames_data.append({
            "pcd_file": frame.pcd_file_path,
            "image_files": frame.image_file_paths,
            "annotations": [
                {
                    "tracking_id": ann.tracking_id,
                    "object_class": next((c["name"] for c in project.object_classes if c["id"] == ann.object_class_id), ann.object_class_id),
                    "position": ann.position,
                    "dimensions": ann.dimensions,
                    "rotation": ann.rotation,
                    "points_count": ann.points_count,
                }
                for ann in annotations
            ],
        })

    return {
        "scene": scene.name,
        "project": project.name,
        "object_classes": project.object_classes,
        "frames": frames_data,
    }
