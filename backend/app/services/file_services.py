from sqlalchemy.orm import Session
from app.models import File, FolderFile
from app.utils import s3_utils
from app.schemas import file_schemas
from app.services.folder_services import verify_folder_access
from app.utils.file_utils import get_extension
from app.core.config import settings
import uuid
from fastapi import HTTPException, status, BackgroundTasks
from math import ceil


def verify_file_access(
    folder_file_id: uuid.UUID,
    db: Session,
    user_id: uuid.UUID,
):
    record = (
        db.query(FolderFile)
        .filter(FolderFile.id == folder_file_id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=404, detail="File not found")
    verify_folder_access(db, user_id, record.folder_id)
    return record


def get_folder_file(db: Session, file_id: str):
    return db.query(FolderFile).filter(FolderFile.file_id == file_id).first()


def get_file(db: Session, file_id: str):
    return db.query(File).filter(File.id == file_id).first()


# Initiate a new multipart upload and create the new File and FolderFile entry for the uploaded file
async def initiate_upload(db: Session, payload: file_schemas.RequestUpload):
    if payload.file_size <= settings.FULL_UPLOAD_SIZE:
        number_of_parts = 1
        part_size = settings.FULL_UPLOAD_SIZE
    else:
        part_size = settings.PART_UPLOAD_SIZE
        number_of_parts = ceil(payload.file_size / part_size)

    upload_id = None
    s3_key = None
    # check if file exists
    new_file = db.query(File).filter(File.content_hash == payload.content_hash).first()
    if new_file:
        new_file.ref_count += 1
        exists = True
        number_of_parts = 0
    else:
        # Create a unique S3 key
        s3_key = f"aegis/{payload.content_hash}"
        # Initiate a new Multipart Upload
        upload_id = s3_utils.create_multipart_upload(s3_key)
        # Create a new entry in File
        new_file = File(
            file_size=payload.file_size,
            s3_key=s3_key,
            content_hash=payload.content_hash,
        )
        exists = False

    db.add(new_file)
    db.flush()

    # Create the FolderFile entry corresponding to the new file
    new_folder_file = FolderFile(
        folder_id=payload.folder_id,
        file_id=new_file.id,
        file_name=payload.file_name,
        file_type=get_extension(payload.file_name),
        encrypted_file_key=payload.encrypted_file_key,
    )
    db.add(new_folder_file)
    db.flush()

    return {
        "s3_key": s3_key,
        "upload_id": upload_id,
        "file_id": new_file.id,
        "folder_file_id": new_folder_file.id,
        "exists": exists,
        "number_of_parts": number_of_parts,
        "part_size": part_size,
    }


def rename_file(
    db: Session, user_id: uuid.UUID, folder_file_id: uuid.UUID, new_name: str
):
    if not new_name or len(new_name.strip()) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid File Name."
        )

    new_name = new_name.strip()
    folder_file = verify_file_access(folder_file_id, db, user_id)

    folder_file.file_name = new_name
    db.add(folder_file)
    db.flush()


# delete function
def delete_file(
    folder_file_id: uuid.UUID,
    db: Session,
    user_id: uuid.UUID,
    background_tasks: BackgroundTasks,
):

    try:
        folder_file = verify_file_access(folder_file_id, db, user_id)
        file = get_file(db, folder_file.file_id)
        file_id = file.id
        s3_key = file.s3_key

        db.delete(folder_file)
        db.commit()

        if not get_file(db, file_id):
            background_tasks.add_task(s3_utils.delete_object, s3_key)

    except Exception as e:
        db.rollback()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Delete operation failed: {str(e)}",
        )


def move_file(
    folder_file_id: uuid.UUID,
    dest_folder_id: uuid.UUID,
    user_id: uuid.UUID,
    new_key: str,
    db: Session,
):
    folder_file = verify_file_access(folder_file_id, db, user_id)
    verify_folder_access(db, user_id, dest_folder_id)
    folder_file.folder_id = dest_folder_id
    folder_file.encrypted_file_key = new_key
    db.add(folder_file)
    db.flush()
