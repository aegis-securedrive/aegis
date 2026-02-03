from fastapi import APIRouter, Depends, HTTPException, status, Response, BackgroundTasks
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.share_schemas import MakeFilePublic
from app.core.dependencies import get_current_user
from app.services.share_services import set_file_public_status, check_file_ownership
from uuid import UUID

router = APIRouter(prefix="/share", tags=["Sharing Services"])

# make a file public
@router.post("/make-file-public")
def make_file_public(
    payload: MakeFilePublic,
    db: Session = Depends(get_db),
    current_user_id: UUID = Depends(get_current_user)
):
    file = check_file_ownership(db, payload.folder_file_id, current_user_id)
    if not file:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Access denied")
    
    set_file_public_status(db, file.file_id, payload.hash, is_public=True)
    db.commit()

    return {
        'status': 'success'
    }


# set public file back to private
@router.post("/make-file-private")
def make_file_private(
    payload: MakeFilePublic,
    db: Session = Depends(get_db),
    current_user_id: UUID = Depends(get_current_user)
):
    file = check_file_ownership(db, payload.folder_file_id, current_user_id)
    if not file:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Access denied")
    
    set_file_public_status(db, file.file_id, hash=None, is_public=False)
    db.commit()

    return {
        'status': 'success'
    }


