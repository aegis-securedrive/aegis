from pydantic import BaseModel, ConfigDict, EmailStr
from uuid import UUID
from typing import Optional, List
from datetime import datetime

class MakeFilePublic(BaseModel):
    folder_file_id: UUID
    hash: Optional[str] = None

class SharedItem(BaseModel):
    id: UUID
    name: str
    type: str
    created_at: datetime
    is_public: bool = False
    wrapped_key: Optional[str] = None
    folder_id: Optional[UUID] = None
    encrypted_folder_key: Optional[str] = None
    owner_username: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

class SharingOverview(BaseModel):
    public_assets: List[SharedItem]
    received_assets: List[SharedItem]
    sent_assets: List[SharedItem]

class PrivateFileShareRequest(BaseModel):
    folder_file_id: UUID
    emails: List[EmailStr]

class SubfolderKeyUpdate(BaseModel):
    folder_id: UUID
    public_subfolder_key: str

class MakeFolderPublicRequest(BaseModel):
    public_folder_key: str
    subfolders: List[SubfolderKeyUpdate] = []

class PrivateFolderStartRequest(BaseModel):
    folder_id: UUID
    emails: List[EmailStr]

class FolderShareItem(BaseModel):
    to_user_id: UUID
    wrapped_key: str

class PrivateFolderConfirmRequest(BaseModel):
    folder_id: UUID
    subfolder_updates: List[SubfolderKeyUpdate]
    shares: List[FolderShareItem]
