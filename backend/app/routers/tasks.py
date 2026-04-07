import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.auth.dependencies import get_current_user
from app.database import get_db
from app.models.task import Task, TaskStatus
from app.models.user import User
from app.schemas.task import TaskOut

router = APIRouter(prefix="/api/tasks", tags=["tasks"])

@router.get("/available", response_model=list[TaskOut])
def available_tasks(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.execute(select(Task).where(Task.status == TaskStatus.available)).scalars().all()

@router.get("/mine", response_model=list[TaskOut])
def my_tasks(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return db.execute(select(Task).where(Task.assigned_to == user.id, Task.status == TaskStatus.in_progress)).scalars().all()

@router.post("/{task_id}/claim", response_model=TaskOut)
def claim_task(task_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.status != TaskStatus.available:
        raise HTTPException(status_code=409, detail="Task not available")
    task.status = TaskStatus.in_progress
    task.assigned_to = user.id
    task.claimed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return task

@router.post("/{task_id}/release", response_model=TaskOut)
def release_task(task_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.assigned_to != user.id:
        raise HTTPException(status_code=403, detail="Not your task")
    task.status = TaskStatus.available
    task.assigned_to = None
    task.claimed_at = None
    db.commit()
    db.refresh(task)
    return task

@router.post("/{task_id}/complete", response_model=TaskOut)
def complete_task(task_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.assigned_to != user.id:
        raise HTTPException(status_code=403, detail="Not your task")
    task.status = TaskStatus.completed
    task.completed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return task
