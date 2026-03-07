from pydantic import BaseModel, BeforeValidator, ConfigDict, Field
from uuid import UUID
from typing import Optional, Annotated, List
from datetime import datetime
from app.schemas.file_schemas import FolderFileRead

LtreeStr = Annotated[str, BeforeValidator(lambda v: str(v) if v is not None else v)]

# Base Folder
class FolderBase(BaseModel):
    name: str

# Read Folder
class FolderRead(FolderBase):
    id: UUID
    created_by: UUID
    created_at: datetime
    path: LtreeStr
    
    model_config = ConfigDict(from_attributes=True)

# User Folder Base
class UserFolderBase(BaseModel):
    folder_id: UUID
    user_id: UUID
    encrypted_folder_key: str
    parent_id: Optional[UUID] = None
    public: bool = False
    readonly: bool = False
    public_folder_key: Optional[str] = None

# User Folder Read
class UserFolderRead(UserFolderBase):
    id: UUID
    name: str 
    created_at: datetime
    path: Optional[str] = None # serialized Ltree
    type: str = "folder"
    public_subfolder_key: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)

# Folder creation request schema
class FolderCreateRequest(FolderBase):
    encrypted_folder_key: str
    parent_folder_id: Optional[UUID] = None

# User folder list item (for GET /folders/me)
class UserFolderListItem(FolderBase):
    id: UUID
    folder_id: UUID
    encrypted_folder_key: str
    parent_id: Optional[UUID] = None
    model_config = ConfigDict(from_attributes=True)


class FolderRenameRequest(BaseModel):
    new_name:str


class FolderMoveRequest(BaseModel):
    target_parent_folder_id: UUID


class FolderUpdateResult(FolderBase):
    id: UUID
    updated_at: datetime
    message: str


class FolderDeleteResult(BaseModel):
    id: UUID
    message: str

class FolderContents(BaseModel):
    folders: List[UserFolderRead]
    files: List[FolderFileRead]

class LoginFolderResponse(BaseModel):
    root_folder: UserFolderRead
    shared_folders: List[UserFolderRead]
