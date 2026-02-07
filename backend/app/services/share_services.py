from sqlalchemy.orm import Session
from app.models import File, FolderFile, UserFolder, User, Share
from uuid import UUID
from fastapi import HTTPException, status

def check_file_ownership(db: Session, folder_file_id: UUID, user_id: UUID):
    return db.query(FolderFile).join(
        UserFolder, FolderFile.folder_id == UserFolder.folder_id
    ).filter(
        FolderFile.id == folder_file_id,
        UserFolder.user_id == user_id
    ).first()

def set_file_public_status(db: Session, folder_file_id: UUID, hash: str, is_public: bool):
    file = db.query(FolderFile).filter(FolderFile.id == folder_file_id).first()
    if file:
        file.public = is_public
        file.public_encrypted_key_hash = hash if is_public else None
        db.flush()
    return file

def get_public_assets(db: Session, user_id: UUID):
    files = db.query(FolderFile).join(UserFolder, FolderFile.folder_id == UserFolder.folder_id).filter(UserFolder.user_id == user_id, FolderFile.public == True).all()
    folders = db.query(UserFolder).filter(UserFolder.user_id == user_id, UserFolder.public == True).all()

    return files, folders

def get_recieved_shares(db: Session, user_id: UUID):
    return db.query(Share).filter(Share.to_user_id == user_id).all()

def get_sent_shares(db: Session, user_id: UUID):
    return db.query(Share).filter(Share.from_user_id == user_id).all()

def get_public_file(db: Session, folder_file_id: UUID):
    folder_file = db.query(FolderFile).filter(
        FolderFile.id == folder_file_id,
        FolderFile.public == True
    ).first()

    if not folder_file:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found or access not granted")
    
    file_entry = db.query(File).filter(File.id == folder_file.file_id).first()

    return folder_file, file_entry