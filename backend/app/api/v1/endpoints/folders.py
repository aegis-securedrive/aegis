from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.services.folder_services import *
from app.schemas.folder_schemas import (
    UserFolderRead,
    FolderCreateRequest,
    UserFolderListItem,
    FolderRenameRequest,
    FolderMoveRequest,
    FolderUpdateResult,
    FolderContents,
)
from app.models import UserFolder, Folder, FolderFile, File
from sqlalchemy_utils import Ltree
from datetime import datetime


router = APIRouter(prefix="/folders", tags=["Folder Services"])


@router.post("/", response_model=UserFolderRead)
def create_new_folder_api(
    payload: FolderCreateRequest,
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user),
):
    folder, user_folder = create_new_folder(
        db,
        payload.name,
        current_user,
        payload.encrypted_folder_key,
        payload.parent_folder_id,
    )
    db.commit()
    return {
        "id": user_folder.id,
        "folder_id": user_folder.folder_id,
        "user_id": user_folder.user_id,
        "encrypted_folder_key": user_folder.encrypted_folder_key,
        "parent_id": user_folder.parent_id,
        "public": user_folder.public,
        "readonly": user_folder.readonly,
        "name": folder.name,
        "created_at": folder.created_at,
        "path": str(folder.path) if folder.path else None,
        "type": "folder",
    }


@router.get("/")
def get_root_folders(
    db: Session = Depends(get_db), user_id: User = Depends(get_current_user)
):
    return get_user_root_folders(db, user_id)


@router.get("/all", response_model=List[UserFolderListItem])
def list_my_folders(
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user),
):
    rows = (
        db.query(UserFolder, Folder.name)
        .join(Folder, Folder.id == UserFolder.folder_id)
        .filter(UserFolder.user_id == current_user)
        .all()
    )
    return [
        UserFolderListItem(
            id=uf.id,
            folder_id=uf.folder_id,
            encrypted_folder_key=uf.encrypted_folder_key,
            parent_id=uf.parent_id,
            name=name,
        )
        for uf, name in rows
    ]


@router.get("/{id}", response_model=FolderContents)
def get_folder(
    id: UUID,
    db: Session = Depends(get_db),
    user_id: User = Depends(get_current_user),
):
    return get_folder_contents(db, id, user_id)


@router.patch("/{folder_id}/rename", response_model=FolderUpdateResult)
def renamefolder(
    folder_id: UUID,
    payload: FolderRenameRequest,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user),
):
    folder = rename_folder(db, user_id, folder_id, payload.new_name)
    db.commit()
    return {
        "id": folder.id,
        "name": folder.name,
        "updated_at": datetime.now(),
        "message": "Folder renamed successfully"
    }


@router.delete("/{folder_id}", status_code=204)
def deletefolder(
    folder_id: UUID,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user),
):
    delete_folder(db, user_id, folder_id)
    db.commit()


@router.patch("/{folder_id}/move", response_model=FolderUpdateResult)
def movefolder(
    folder_id: UUID,
    payload: FolderMoveRequest,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user),
):
    folder = move_folder(db, user_id, folder_id, payload.target_parent_folder_id)
    db.commit()
    return {
        "id": folder.id,
        "name": folder.name,
        "updated_at": datetime.now(),
        "message": "Folder moved successfully"
    }
