from sqlalchemy.orm import Session
from app.models import File, FolderFile, UserFolder
from app.utils import s3_utils
import uuid
from datetime import datetime
from fastapi import HTTPException,status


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
    extension = get_extension(file_name)
    # Create a new entry in File
    new_file = File(
        file_size=file_size, s3_key=s3_key, content_hash=s3_key,  file_type=extension  # Temporary placeholder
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

#Helper functions for rename
def get_extension(filename:str)-> str:
    if not filename:
        return ""
    
    if filename.startswith(".") and filename.count(".")==1:
        return ""
    
    for i in range(len(filename)-1,-1,-1):
        if filename[i]==".":
            if(i==0):
                return ""  #hidden file
            return filename[i:]
        
    return ""



#Rename functions for a file
def rename_file(db:Session, user_id:uuid.UUID ,folder_file_id:uuid.UUID ,new_name:str):

    if not new_name or len(new_name.strip())==0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST , detail="FileName cannot be empty")
    
    new_name=new_name.strip()
    invalid_chars = ['/', '\\', ':', '*', '?', '"', '<', '>', '|']
    for char in invalid_chars:
        if char in new_name:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Filename cannot contain '{char}'")


    folder_file= db.query(FolderFile).filter(FolderFile.id==folder_file_id).first()
    if not folder_file:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND , detail="No such file exits")
    

    user_folder= db.query(UserFolder).filter(UserFolder.folder_id==folder_file.folder_id , UserFolder.user_id==user_id, UserFolder.readonly==False).first()
    if not user_folder:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No write permission allowed.")
    
    old_name=folder_file.file_name
    
    new_ext=get_extension(new_name)
    old_ext=get_extension(old_name)
    if new_ext != old_ext:
        new_name=new_name+old_ext

    #checking for duplication
    if new_name.lower()!= folder_file.file_name.lower():
        existing_file= db.query(FolderFile).filter(FolderFile.folder_id==folder_file.folder_id, FolderFile.file_name==new_name).first()
        if existing_file:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Filename already exists")
        

    folder_file.file_name=new_name
    db.add(folder_file)
    db.flush()
    db.commit()
    updated_at= datetime.now()

    return { "folder_file_id":folder_file_id, "old_name":old_name ,"new_name":new_name ,"updated_at":updated_at }

