from sqlalchemy.orm import Session
from app.models import User, Folder, UserFolder, File
from app.schemas.folder_schemas import FolderBase, UserFolderBase
from uuid import UUID
from sqlalchemy_utils import Ltree

def create_folder(db: Session, folder_data: FolderBase, creator_id: UUID):
    db_folder = Folder(
        name=folder_data.name,
        public=folder_data.public,
        created_by=creator_id
    )
    db.add(db_folder),
    db.flush()
    return db_folder


def create_user_folder(db: Session, user_folder_data: UserFolderBase):
    db_user_folder = UserFolder(
        folder_id = user_folder_data.folder_id,
        user_id = user_folder_data.user_id,
        encrypted_folder_key = user_folder_data.encrypted_folder_key,
        parent_id = user_folder_data.parent_id,
        path = Ltree(user_folder_data.path),
        readonly = user_folder_data.readonly
    )

    db.add(db_user_folder)
    db.flush()
    return db_user_folder

