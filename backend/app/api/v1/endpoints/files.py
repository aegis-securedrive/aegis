from fastapi import Depends, APIRouter, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas import file_schemas
from app.services import file_services, folder_services
from app.utils import s3_utils
from app.core.dependencies import get_current_user
from app.models import UserFolder, File
from uuid import UUID
import uuid

router = APIRouter(prefix="/files", tags=["File services"])


@router.post("/upload", response_model=file_schemas.UploadResponse)
async def upload_file(
    payload: file_schemas.RequestUpload,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user),
):
    folder_access = folder_services.verify_folder_access(db, user_id, payload.folder_id)
    response = await file_services.initiate_upload(db, payload)
    if not response["exists"]:
        response["presigned_urls"] = s3_utils.generate_presigned_urls(
            response["number_of_parts"], response["s3_key"], response["upload_id"]
        )
    db.commit()
    return response


@router.post("/complete")
async def complete_upload(
    payload: file_schemas.CompleteUpload,
    db=Depends(get_db),
    user_id=Depends(get_current_user),
):
    file_services.verify_file_access(payload.folder_file_id, db, user_id)
    parts = [p.model_dump() for p in payload.parts]
    s3_utils.complete_multipart_upload(payload.s3_key, payload.upload_id, parts)
    return {"status": "Complete"}


@router.get("/download/{folder_file_id}", response_model=file_schemas.download_response)
async def download_file(
    folder_file_id: UUID,
    db: Session = Depends(get_db),
    user_id=Depends(get_current_user),
):
    folder_file = file_services.verify_file_access(folder_file_id, db, user_id)
    file_entry = db.query(File).filter(File.id == folder_file.file_id).first()
    if not file_entry:
        raise HTTPException(status_code=404, detail="File not found")
    url = s3_utils.get_download_url(file_entry.s3_key, folder_file.file_name)
    user_folder = (
        db.query(UserFolder)
        .filter(
            UserFolder.user_id == user_id,
            UserFolder.folder_id == folder_file.folder_id,
        )
        .first()
    )
    return {
        "download_url": url,
        "file_name": folder_file.file_name,
        "encrypted_file_key": folder_file.encrypted_file_key,
        "encrypted_folder_key": user_folder.encrypted_folder_key if user_folder else None,
    }


@router.patch(
    "/folder_files/{folder__file_id}/rename", response_model=file_schemas.RenameResult
)
async def rename_file_in_folder(
    payload: file_schemas.Rename,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user),
):
    result = file_services.rename_file(
        db=db,
        user_id=user_id,
        folder_file_id=payload.folder_file_id,
        new_name=payload.new_name,
    )
    return result


@router.delete(
    "/folder_files/{folder_file_id}/delete", response_model=file_schemas.DeleteResult
)
async def delete_file(
    folder_file_id: uuid.UUID,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user),
):
    if delete_data is None:
        delete_data = file_schemas.FileDelete()

    if not delete_data.confirm:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Deletion not confirmed"
        )

    result = file_services.delete_file(
        folder_file_id=folder_file_id, db=db, user_id=user_id
    )
    return result


@router.patch(
    "/folder_files/{folder_file_id}/move", response_model=file_schemas.MoveResult
)
async def delete_file(
    payload: file_schemas.Move,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_current_user),
):
    result = file_services.move_file(
        folder_file_id=payload.folder_file_id,
        dest_folder_id=payload.target_folder_id,
        db=db,
        user_id=user_id,
    )
    return result
