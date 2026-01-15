from sqlalchemy.orm import Session
from app.models import File, FolderFile
from app.utils import s3_utils
import uuid


# Initiate a new multipart upload and create the new File and FolderFile entry for the uploaded file
async def initiate_upload(
    db: Session,
    user_id: uuid.UUID,
    file_name: str,
    file_size: int,
    folder_id: uuid.UUID,
):
    # Create a unique S3 key
    s3_key = f"aegis/{user_id}/{uuid.uuid4()}"

    # Initiate a new Multipart Upload
    upload_id = s3_utils.create_multipart_upload(s3_key)

    # Create a new entry in File
    new_file = File(
        file_size=file_size, s3_key=s3_key, content_hash=s3_key  # Temporary placeholder
    )
    db.add(new_file)
    db.flush()

    # Create the FolderFile entry corresponding to the new file
    new_folder_file = FolderFile(
        folder_id=folder_id, file_id=new_file.id, file_name=file_name
    )
    db.add(new_folder_file)
    db.flush()
    db.commit()

    return {
        "s3_key": s3_key,
        "upload_id": upload_id,
        "file_id": new_file.id,
        "folder_file_id": new_folder_file.id,
    }

def get_folder_file(db: Session, file_id: str):
    return db.query(FolderFile).filter(FolderFile.file_id == file_id).first()

def get_file(db: Session, file_id: str):
    return db.query(File).filter(File.id==file_id).first()