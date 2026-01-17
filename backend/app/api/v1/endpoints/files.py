from fastapi import Depends, APIRouter, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas import file_schemas
from app.services import file_services
from app.utils import s3_utils
from app.utils.auth_utils import get_current_user
from math import ceil

router = APIRouter(prefix="/files", tags=["File services"])


@router.post("/upload", response_model=file_schemas.UploadResponse)
async def upload_file(
    payload: file_schemas.RequestUpload, db: Session = Depends(get_db), current_user: str = Depends(get_current_user)
):
    response = await file_services.initiate_upload(
        db, payload.user_id, payload.file_name, payload.file_size, payload.folder_id
    )
    number_of_parts = ceil(payload.file_size / payload.part_size)
    response["presigned_urls"] = s3_utils.generate_presigned_urls(
        number_of_parts, response["s3_key"], response["upload_id"]
    )

    return response

@router.post("/complete")
async def complete_upload(payload: file_schemas.CompleteUpload):
    parts = [p.model_dump() for p in payload.parts]
    s3_utils.complete_multipart_upload(payload.s3_key, payload.upload_id, parts)
    return {"status": "Complete"}

@router.get("/download/{file_id}")
async def download_file(file_id: str, db: Session = Depends(get_db)):
    folder_file = file_services.get_folder_file(db, file_id)
    
    if not folder_file:
        raise HTTPException(status_code=404, detail="File not found")
    
    file = file_services.get_file(db, file_id)
    
    url = s3_utils.get_download_url(file.s3_key, folder_file.file_name)
    
    return {"download_url": url}