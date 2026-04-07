import uuid
from sqlalchemy import String, Integer, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql.sqltypes import TIMESTAMP

from app.database import Base


class Annotation(Base):
    __tablename__ = "annotations"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    frame_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("frames.id"), nullable=False
    )
    tracking_id: Mapped[str] = mapped_column(
        String(100), index=True, nullable=False
    )
    object_class_id: Mapped[str] = mapped_column(String(100), nullable=False)
    position: Mapped[dict] = mapped_column(JSONB, nullable=False)  # {x, y, z}
    dimensions: Mapped[dict] = mapped_column(JSONB, nullable=False)  # {l, w, h}
    rotation: Mapped[dict] = mapped_column(JSONB, nullable=False)  # {yaw}
    points_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    created_at: Mapped[TIMESTAMP] = mapped_column(
        TIMESTAMP(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[TIMESTAMP] = mapped_column(
        TIMESTAMP(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
