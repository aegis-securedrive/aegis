from pydantic import BaseModel
from uuid import UUID
from typing import List, Optional
from datetime import datetime


# Request Upload
class RequestUpload(BaseModel):
    file_name: str
    file_size: int
    folder_id: UUID
    content_hash: str
    encrypted_file_key: str


# Helper for Upload Response storing the part number and the corresponding presigned url
class PresignedURL(BaseModel):
    part_number: int
    url: str


# Upload Reponse
class UploadResponse(BaseModel):
    s3_key: Optional[str] = None
    upload_id: Optional[str] = None
    file_id: UUID
    folder_file_id: UUID
    part_size: int
    number_of_parts: int
    exists: bool
    presigned_urls: Optional[List[PresignedURL]] = None


# Helper for Complete Upload containing the part number and the corresponding E-tag
class PartEtag(BaseModel):
    PartNumber: int
    ETag: str

    class Config:
        populate_by_name = True


# Complete Upload
class CompleteUpload(BaseModel):
    upload_id: str
    s3_key: str
    folder_file_id: UUID
    file_id: UUID
    content_hash: str
    parts: List[PartEtag]


# File Rename
class Rename(BaseModel):
    new_name: str
    folder_file_id: UUID


class RenameResult(BaseModel):
    folder_file_id: UUID
    new_name: str
    old_name: str
    updated_at: datetime


# File Download
class download_response(BaseModel):
    download_url: str
    encrypted_file_key: str
    file_name: str
    encrypted_folder_key: Optional[str] = None

# File Deletion
class DeleteResult(BaseModel):
    folder_file_id: UUID
    file_id: UUID
    remaining_ref: int
    message: str


# File Move
class Move(BaseModel):
    folder_file_id: UUID
    target_folder_id: UUID


class MoveResult(BaseModel):
    folder_file_id: UUID
    file_id: UUID
    src_folder_id: UUID
    dest_folder_id: UUID
    file_name: str
    moved_at: datetime
