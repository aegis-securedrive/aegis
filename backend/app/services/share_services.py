from sqlalchemy.orm import Session
from app.models import File, FolderFile, UserFolder
from uuid import UUID

def check_file_ownership(db: Session, folder_file_id: UUID, user_id: UUID):
    return db.query(FolderFile).join(
        UserFolder, FolderFile.folder_id == UserFolder.folder_id
    ).filter(
        FolderFile.id == folder_file_id,
        UserFolder.user_id == user_id
    ).first()

def set_file_public_status(db: Session, file_id: UUID, hash: str, is_public: bool):
    file = db.query(File).filter(File.id == file_id).first()
    if file:
        file.public = is_public
        file.public_encrypted_key_hash = hash if is_public else None
        db.flush()
    return file