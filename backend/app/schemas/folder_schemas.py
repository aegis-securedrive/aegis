from pydantic import BaseModel
from uuid import UUID
from typing import Optional
from datetime import datetime
# Base Folder
class FolderBase(BaseModel):
    name: str
    public: bool = False

# Read Folder
class FolderRead(FolderBase):
    id: UUID
    created_by: UUID
    created_at: datetime

# User Folder Base
class UserFolderBase(BaseModel):
    folder_id: UUID
    user_id: UUID
    encrypted_folder_key: str
    parent_id: Optional[UUID] = None
    path: str
    readonly: bool = False

# User Folder Read
class UserFolderRead(UserFolderBase):
    id: UUID
    created_at: datetime