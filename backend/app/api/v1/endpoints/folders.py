from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.services.folder_services import create_folder, create_user_folder, verify_folder_access , move_folder, delete_folder, rename_folder
from app.schemas.folder_schemas import FolderBase, UserFolderBase, UserFolderRead, FolderCreateRequest, UserFolderListItem, FolderRenameRequest, FolderMoveRequest, FolderUpdateResult, FolderDeleteResult
from app.models import UserFolder, Folder, FolderFile, File
from sqlalchemy_utils import Ltree
from datetime import datetime


router = APIRouter(prefix="/folders", tags=['Folder Services'])


@router.get("/me", response_model=List[UserFolderListItem])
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


@router.get("/{folder_id}/files")
def list_folder_files(
    folder_id: UUID,
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user),
):
    """List files in a folder. Verifies folder access."""
    verify_folder_access(db, current_user, folder_id)
    files = (
        db.query(FolderFile, File.file_size)
        .join(File, File.id == FolderFile.file_id)
        .filter(FolderFile.folder_id == folder_id)
        .all()
    )

    sub_folders = (db.query(UserFolder,Folder.name)
                   .join(Folder, Folder.id == UserFolder.folder_id)
                   .filter(UserFolder.user_id==current_user,
                    UserFolder.parent_id.in_(db.query(UserFolder.id)
                                             .filter(UserFolder.folder_id==folder_id, UserFolder.user_id==current_user)))
                    .all())

    result =[]

    for uf, name in sub_folders:
        result.append({
            "id": str(uf.id),
            "folder_id": str(uf.folder_id),
            "name": name,
            "type": "folder",
            "created_at": uf.created_at.isoformat(),
            "size": 0 
        })

    for f, size in files:
        result.append({
            "id": str(f.id),
            "folder_file_id": str(f.id),
            "file_id": str(f.file_id),
            "name": f.file_name,
            "type": "file",
            "created_at": f.created_at.isoformat() if f.created_at else None,
            "encrypted_file_key": f.encrypted_file_key,
            "public": f.public,
            "size": size,
        })


    return result

@router.post("/", response_model=UserFolderRead)
def create_new_folder(
    payload: FolderCreateRequest,
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user)
):
    try:
        new_folder = create_folder(
            db=db,
            folder_data=FolderBase(
                name=payload.name, public=False, path="root"
            ),
            creator_id=current_user
        )

        path_segment = str(new_folder.id).replace("-", "_")

        parent = db.query(UserFolder).filter(
            UserFolder.id == payload.parent_user_folder_id,
            UserFolder.user_id == current_user
        ).first()

        if not parent:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Parent folder not found")

        parent_folder = db.query(Folder).filter(Folder.id == parent.folder_id).first()
        if not parent_folder:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Parent folder structure missing")
        
        full_path = f"{parent_folder.path}.{path_segment}"
        new_folder.path = Ltree(full_path)

        user_folder = create_user_folder(
            db=db,
            user_folder_data=UserFolderBase(
                folder_id=new_folder.id,
                user_id=current_user,
                encrypted_folder_key=payload.encrypted_folder_key,
                parent_id=payload.parent_user_folder_id,
                readonly=False
            )
        )

        db.commit()
        return user_folder
    
    except Exception as e:
        db.rollback()
        print(f"Folder creation error: {e}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not create folder.")
        


@router.patch("/{folder_id}/rename", response_model=FolderUpdateResult)
def renamefolder(folder_id: UUID, payload:FolderRenameRequest, db:Session =Depends(get_db), user_id: str= Depends(get_current_user)):
    folder=rename_folder(db, user_id, folder_id, payload.new_name)
    return {
        "id": folder.id,
        "name": folder.name,
        "updated_at": folder.updated_at,
        "message": "Folder renamed successfully"
    }



@router.delete("/{folder_id}", status_code=204)
def deletefolder(folder_id: UUID , db:Session =Depends(get_db), user_id: str =Depends(get_current_user)):
    delete_folder(db,user_id,folder_id)
    return 


@router.patch("/{folder_id}/move", response_model=FolderUpdateResult)
def movefolder( folder_id: UUID, payload:FolderMoveRequest , db:Session=Depends(get_db), user_id:str=Depends(get_current_user)):
    folder= move_folder(db,user_id,folder_id,payload.target_parent_folder_id)
    return{
        "id": folder.id,
        "name": folder.name,
        "updated_at": folder.updated_at,
        "message": "Folder moved successfully"
    }

    