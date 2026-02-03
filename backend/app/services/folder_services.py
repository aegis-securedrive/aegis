from sqlalchemy.orm import Session
from app.models import User, Folder, UserFolder, File
from app.schemas.folder_schemas import FolderBase, UserFolderBase
from uuid import UUID
from sqlalchemy_utils import Ltree
from sqlalchemy import select, exists
from fastapi import HTTPException, status


def create_folder(db: Session, folder_data: FolderBase, creator_id: UUID):
    db_folder = Folder(
        name=folder_data.name, public=folder_data.public, created_by=creator_id, path=Ltree(folder_data.path),
    )
    db.add(db_folder),
    db.flush()
    return db_folder


def create_user_folder(db: Session, user_folder_data: UserFolderBase):
    db_user_folder = UserFolder(
        folder_id=user_folder_data.folder_id,
        user_id=user_folder_data.user_id,
        encrypted_folder_key=user_folder_data.encrypted_folder_key,
        parent_id=user_folder_data.parent_id,
        readonly=user_folder_data.readonly,
    )

    db.add(db_user_folder)
    db.flush()
    return db_user_folder


def verify_folder_access(db: Session, user_id: UUID, folder_id: UUID):
    target_folder = db.query(Folder).filter(Folder.id == folder_id).first()
    if not target_folder:
        raise HTTPException(status_code=404, detail="Folder not found")
    
    if target_folder.public:
        has_access = True
    else:
        has_access = db.query(
            exists().where(
                UserFolder.user_id == user_id,
                Folder.id == UserFolder.folder_id,
                Folder.path.ancestor_of(target_folder.path)
            )
        ).scalar()

    if not has_access:
        raise HTTPException(
            status_code=404,
            detail="Folder not Found"
        )
        
    return target_folder