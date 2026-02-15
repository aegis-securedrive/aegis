import uuid
from datetime import datetime
from typing import List, TYPE_CHECKING
from sqlalchemy import String, DateTime, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base

if TYPE_CHECKING:
    from .folders import UserFolder

class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    username: Mapped[str] = mapped_column(String(127), nullable=False)
    auth_hash: Mapped[str] = mapped_column(String, nullable=False)
    rsa_public_key: Mapped[str] = mapped_column(String, nullable=False)
    rsa_encrypted_private_key: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    # Use string "UserFolder" instead of the class object
    folders: Mapped[List["UserFolder"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )