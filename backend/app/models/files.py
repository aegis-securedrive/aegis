import uuid
from datetime import datetime
from typing import TYPE_CHECKING
from sqlalchemy import (
    String,
    Boolean,
    DateTime,
    Integer,
    BigInteger,
    ForeignKey,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base

if TYPE_CHECKING:
    from .folders import Folder


class File(Base):
    __tablename__ = "files"
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    content_hash: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    s3_key: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    ref_count: Mapped[int] = mapped_column(Integer, default=1)


class FolderFile(Base):
    __tablename__ = "folder_files"
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    folder_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("folders.id", ondelete="CASCADE"), nullable=False
    )
    file_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("files.id", ondelete="RESTRICT"), nullable=False
    )

    file_name: Mapped[str] = mapped_column(String, nullable=False)
    encrypted_file_key: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    file_type: Mapped[str] = mapped_column(
        String, nullable=False, server_default=text("'application/octet-stream'")
    )
    public: Mapped[bool] = mapped_column(Boolean, default=False)
    public_encrypted_key_hash: Mapped[str] = mapped_column(String, nullable=True)

    folder: Mapped["Folder"] = relationship(back_populates="files")
    file_meta: Mapped["File"] = relationship("File")


class PendingDeletes(Base):
    __tablename__ = "pending_deletions"

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    file_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("files.id", ondelete="CASCADE"), nullable=False
    )
    marked_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
