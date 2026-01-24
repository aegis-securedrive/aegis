from pydantic import BaseModel
from uuid import UUID

class MakeFilePublic(BaseModel):
    folder_file_id: UUID
    hash: str

