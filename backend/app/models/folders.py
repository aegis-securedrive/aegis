import uuid
from datetime import datetime
from typing import List, Optional, TYPE_CHECKING
from sqlalchemy import String, Boolean, DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy_utils import Ltree, LtreeType
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base

if TYPE_CHECKING:
    from .files import FolderFile
    from .users import User

class Folder(Base):
    __tablename__ = "folders"
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    name: Mapped[str] = mapped_column(String, nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    path: Mapped[Ltree] = mapped_column(LtreeType, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    files: Mapped[List["FolderFile"]] = relationship(
        back_populates="folder", cascade="all, delete-orphan"
    )
    user_folders: Mapped[List["UserFolder"]] = relationship(
        back_populates="folder",
        cascade="all, delete-orphan",
        foreign_keys="[UserFolder.folder_id]",
    )

class UserFolder(Base):
    __tablename__ = "user_folders"
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    folder_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("folders.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    parent_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("folders.id", ondelete="CASCADE"), nullable=True
    )

    encrypted_folder_key: Mapped[str] = mapped_column(String, nullable=False)
    readonly: Mapped[bool] = mapped_column(Boolean, default=False)
    public: Mapped[bool] = mapped_column(Boolean, default=False)
    public_folder_key: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    public_subfolder_key: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    user: Mapped["User"] = relationship(back_populates="folders")
    folder: Mapped["Folder"] = relationship(
        back_populates="user_folders",
        foreign_keys=[folder_id],
    )