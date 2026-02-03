from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.services.folder_services import create_folder, create_user_folder, verify_folder_access
from app.schemas.folder_schemas import FolderBase, UserFolderBase, UserFolderRead, FolderCreateRequest, UserFolderListItem
from app.models import UserFolder, Folder, FolderFile, File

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
    return [
        {
            "id": str(f.id),
            "folder_file_id": str(f.id),
            "file_id": str(f.file_id),
            "file_name": f.file_name,
            "created_at": f.created_at.isoformat() if f.created_at else None,
            "file_size": size,
        }
        for f, size in files
    ]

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
                name=payload.name, public=False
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
        
        full_path = f"{parent.path}.{path_segment}"

        user_folder = create_user_folder(
            db=db,
            user_folder_data=UserFolderBase(
                folder_id=new_folder.id,
                user_id=current_user,
                encrypted_folder_key=payload.encrypted_folder_key,
                parent_id=payload.parent_user_folder_id,
                path=full_path,
                readonly=False
            )
        )

        db.commit()
        return user_folder
    
    except Exception as e:
        db.rollback()
        print(f"Folder creation error: {e}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not create folder.")
        

