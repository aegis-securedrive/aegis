from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from app.core.database import get_db
from app.utils.auth_utils import get_current_user
from app.services.folder_services import create_folder, create_user_folder
from app.schemas.folder_schemas import FolderBase, UserFolderBase, UserFolderRead, FolderCreateRequest
from app.models import UserFolder

router = APIRouter(prefix="/folders", tags=['Folder Services'])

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
        

