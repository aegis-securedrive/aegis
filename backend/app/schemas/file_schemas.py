from pydantic import BaseModel
from uuid import UUID
from typing import List
from datetime import datetime

# Request Upload
class RequestUpload(BaseModel):
    user_id: UUID
    file_name: str
    file_size: int
    folder_id: UUID
    part_size: int

# Helper for Upload Response storing the part number and the corresponding presigned url
class PresignedURL(BaseModel):
    part_number: int
    url: str

# Upload Reponse
class UploadResponse(BaseModel):
    s3_key: str
    upload_id: str
    file_id: UUID
    folder_file_id: UUID
    presigned_urls: List[PresignedURL]

# Helper for Complete Upload containing the part number and the corresponding E-tag
class PartEtag(BaseModel):
    PartNumber: int
    ETag: str

# Complete Upload
class CompleteUpload(BaseModel):
    upload_id: str
    s3_key: str
    parts: List[PartEtag]
    file_id: UUID

#File Rename
class FileRename(BaseModel):
    new_name:str

class FileRenameRes(BaseModel):
    folder_file_id:UUID
    new_name:str
    old_name:str
    updated_at:datetime

#File Deletion
class FileDelete(BaseModel):
    confirm :bool=True

class FileDeleteRes(BaseModel):
    folder_file_id: UUID
    file_id: UUID
    remaining_ref : int
    message:str

#File Move
class FileMove(BaseModel):
    target_folder_id:UUID

class FileMoveRes(BaseModel):
    folder_file_id: UUID
    file_id:UUID
    src_folder_id:UUID
    dest_folder_id:UUID
    file_name: str
    moved_at: datetime