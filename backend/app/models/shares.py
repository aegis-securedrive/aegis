import uuid
from datetime import datetime
from typing import Optional, TYPE_CHECKING
from sqlalchemy import String, Boolean, DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base

if TYPE_CHECKING:
    from .users import User
    from .folders import Folder
    from .files import FolderFile

class Share(Base):
    __tablename__ = "shares"
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    folder_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("folders.id"))
    file_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("folder_files.id"))

    from_user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id"), nullable=False
    )
    to_user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id"), nullable=False
    )

    wrapped_key: Mapped[str] = mapped_column(String, nullable=False)
    readonly: Mapped[bool] = mapped_column(Boolean, default=True)
    shared_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    sender: Mapped["User"] = relationship("User", foreign_keys=[from_user_id])
    recipient: Mapped["User"] = relationship("User", foreign_keys=[to_user_id])
    folder: Mapped[Optional["Folder"]] = relationship("Folder")
    folder_file: Mapped[Optional["FolderFile"]] = relationship("FolderFile")