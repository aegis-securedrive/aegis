from sqlalchemy.orm import mapped_column, Mapped, relationship
from datetime import datetime
from typing import List, Optional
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
from sqlalchemy_utils import Ltree, LtreeType
from app.core.database import Base
import uuid


# Users model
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
    public_encrypted_folder_key: Mapped[Optional[str]] = mapped_column(String, nullable=True) # Public key (LinkKey wrapped)
    public_hash: Mapped[Optional[str]] = mapped_column(String, index=True, nullable=True) # To lookup the URL
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    folders: Mapped[List["UserFolder"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


# Files model
class File(Base):
    __tablename__ = "files"

    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    content_hash: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    s3_key: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    ref_count: Mapped[int] = mapped_column(Integer, default=1)


# Folders model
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
        back_populates="folder", cascade="all, delete-orphan"
    )


# UserFolders model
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
        ForeignKey("user_folders.id", ondelete="CASCADE"), nullable=True
    )

    encrypted_folder_key: Mapped[str] = mapped_column(String, nullable=False)

    readonly: Mapped[bool] = mapped_column(Boolean, default=False)
    public: Mapped[bool] = mapped_column(Boolean, default=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    user: Mapped["User"] = relationship(back_populates="folders")
    folder: Mapped["Folder"] = relationship(back_populates="user_folders")


# FolderFile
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


# Share model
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
