from fastapi import Depends, APIRouter, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas import file_schemas
from app.services import file_services
from app.utils import s3_utils
from app.utils.auth_utils import get_current_user
from math import ceil
import uuid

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


@router.patch("/folder_files/{folder__file_id}/rename",  response_model=file_schemas.FileRenameRes)
async def rename_file_in_folder(folder_file_id: uuid.UUID, rename_data: file_schemas.FileRename , db: Session = Depends(get_db), current_user : str=Depends(get_current_user)):
    user_uuid=uuid.UUID(current_user)

    result= file_services.rename_file(db=db , user_id=user_uuid , folder_file_id=folder_file_id ,new_name=rename_data.new_name)
    return result


@router.delete("/folder_files/{folder_file_id}/delete", response_model=file_schemas.FileDeleteRes)
async def delete_file(folder_file_id: uuid.UUID, delete_data: file_schemas.FileDelete =None ,db: Session =Depends(get_db), current_user:str =Depends(get_current_user)):
    user_id=uuid.UUID(current_user)

    if delete_data is None:
        delete_data= file_schemas.FileDelete()
    
    if not delete_data.confirm:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Deletion not confirmed")
    
    result = file_services.delete_file(folder_file_id= folder_file_id,db = db, user_id=user_id)
    return result


@router.patch("/folder_files/{folder_file_id}/move", response_model=file_schemas.FileMoveRes)
async def delete_file(folder_file_id: uuid.UUID, move_data: file_schemas.FileMove,db:Session=Depends(get_db), current_user:str= Depends(get_current_user)):
    user_id=uuid.UUID(current_user)

    result=file_services.move_file(folder_file_id=folder_file_id, dest_folder_id=move_data.dest_folder_id, db=db, user_id=user_id)
    return result


