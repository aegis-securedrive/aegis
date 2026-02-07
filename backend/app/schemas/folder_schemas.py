from pydantic import BaseModel, BeforeValidator, ConfigDict
from uuid import UUID
from typing import Optional, Annotated
from datetime import datetime

LtreeStr = Annotated[str, BeforeValidator(lambda v: str(v) if v is not None else v)]

# Base Folder
class FolderBase(BaseModel):
    name: str
    path: LtreeStr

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
    public: bool = False

    readonly: bool = False

# User Folder Read
class UserFolderRead(UserFolderBase):
    id: UUID
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

# Folder creation request schema
class FolderCreateRequest(BaseModel):
    name: str
    encrypted_folder_key: str
    parent_user_folder_id: Optional[UUID] = None


# User folder list item (for GET /folders/me)
class UserFolderListItem(BaseModel):
    id: UUID
    folder_id: UUID
    encrypted_folder_key: str
    parent_id: Optional[UUID] = None
    name: str
    model_config = ConfigDict(from_attributes=True)


class FolderRenameRequest(BaseModel):
    new_name:str


class FolderMoveRequest(BaseModel):
    target_parent_folder_id: UUID


class FolderUpdateResult(BaseModel):
    id: UUID
    name: str
    updated_at: datetime
    message: str


class FolderDeleteResult(BaseModel):
    id: UUID
    message: str
