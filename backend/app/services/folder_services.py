from sqlalchemy.orm import Session
from app.models import User, Folder, UserFolder, File
from app.schemas.folder_schemas import FolderBase, UserFolderBase
from uuid import UUID
from sqlalchemy_utils import Ltree
from sqlalchemy import select, exists
from fastapi import HTTPException, status
from app.models import FolderFile, Share



def create_folder(db: Session, folder_data: FolderBase, creator_id: UUID):
    db_folder = Folder(
        name=folder_data.name, public=folder_data.public, created_by=creator_id, path=Ltree(folder_data.path),
    )
    db.add(db_folder)
    db.flush()
    return db_folder


def create_user_folder(db: Session, user_folder_data: UserFolderBase):
    db_user_folder = UserFolder(
        folder_id=user_folder_data.folder_id,
        user_id=user_folder_data.user_id,
        encrypted_folder_key=user_folder_data.encrypted_folder_key,
        parent_id=user_folder_data.parent_id,
        readonly=user_folder_data.readonly,
    )

    db.add(db_user_folder)
    db.flush()
    return db_user_folder


def verify_folder_access(db: Session, user_id: UUID, folder_id: UUID):
    target_folder = db.query(Folder).filter(Folder.id == folder_id).first()
    if not target_folder:
        raise HTTPException(status_code=404, detail="Folder not found")
    
    if target_folder.public:
        has_access = True
    else:
        has_access = db.query(
            exists().where(
                UserFolder.user_id == user_id,
                Folder.id == UserFolder.folder_id,
                Folder.path.ancestor_of(target_folder.path)
            )
        ).scalar()

    if not has_access:
        raise HTTPException(
            status_code=404,
            detail="Folder not Found"
        )
        
    return target_folder


def rename_folder(db:Session , user_id:UUID, folder_id: UUID, new_name: str):
    user_folder= db.query(UserFolder).filter(UserFolder.user_id == user_id, UserFolder.folder_id == folder_id, UserFolder.readonly==False).first()

    if not user_folder:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,detail="No write access to this folder")

    folder= db.query(Folder).filter(Folder.id==folder_id).first()
    if not folder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Folder not found")

    folder.name=new_name
    db.add(folder)
    db.commit()
    db.flush()
    return folder


def delete_folder(db: Session, user_id: UUID, folder_id: UUID):
    target_folder= db.query(Folder).filter(Folder.id==folder_id).first()
    if not target_folder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Folder not found")

    root_user_folder= db.query(UserFolder).filter(UserFolder.user_id==user_id, UserFolder.folder_id==folder_id, UserFolder.readonly==False).first()
    if not root_user_folder:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,detail="No write access to this folder")

    # 1. Identify all folders to delete 
    all_folders = db.query(Folder).filter(
        (Folder.id == folder_id) | (Folder.path.descendant_of(target_folder.path))
    ).all()
    all_folder_ids = [f.id for f in all_folders]

    # 2. Identify all files in these folders 
    all_files = db.query(FolderFile.id).filter(FolderFile.folder_id.in_(all_folder_ids)).all()
    all_file_ids = [f.id for f in all_files]

    # 3. Delete Shares associated with these Folders OR Files
    db.query(Share).filter(Share.folder_id.in_(all_folder_ids)).delete(synchronize_session=False)
    if all_file_ids:
        db.query(Share).filter(Share.file_id.in_(all_file_ids)).delete(synchronize_session=False)

    # 4. Delete all Files (FolderFile) in these folders
    db.query(FolderFile).filter(FolderFile.folder_id.in_(all_folder_ids)).delete(synchronize_session=False)

    # 5. Delete all UserFolder associations for these folders
    db.query(UserFolder).filter(UserFolder.folder_id.in_(all_folder_ids)).delete(synchronize_session=False)

    # 6. Delete the Folders themselves
    db.query(Folder).filter(Folder.id.in_(all_folder_ids)).delete(synchronize_session=False)

    db.commit()
    db.flush()
    return True


def move_folder(db:Session , user_id:UUID, folder_id:UUID, target_parent_id:UUID):
  
    source_folder=db.query(Folder).filter(Folder.id==folder_id).first()
    source_user_folder= db.query(UserFolder).filter(UserFolder.user_id==user_id, UserFolder.folder_id==folder_id, UserFolder.readonly==False).first()
    if not source_user_folder or not source_folder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,detail="Source folder not found or access denied")


    target_folder=db.query(Folder).filter(Folder.id==target_parent_id).first()
    target_user_folder= db.query(UserFolder).filter(UserFolder.user_id==user_id, UserFolder.folder_id==target_parent_id, UserFolder.readonly==False).first()
    if not target_user_folder or not target_folder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,detail="Destination folder not found or access denied")


    if target_folder.path.descendant_of(source_folder.path):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,detail="Cannot move folder into its own subfolder")

    source_user_folder.parent_id=target_user_folder.id
    old_path= source_folder.path
    new_path_prefix=f"{target_folder.path}.{str(source_folder.id).replace('-','_')}"

    descendants= db.query(Folder).filter(Folder.path.descendant_of(old_path)).all()
    for folder in descendants:
        curr_path_str=str(folder.path)
        old_path_str= str(old_path)

        if curr_path_str==old_path_str:
            suffix= ""
        else:
            suffix=curr_path_str[len(old_path_str):]
        
        folder.path=Ltree(new_path_prefix + suffix)

    db.add_all(descendants)
    db.add(source_user_folder)
    db.commit()
    db.flush()
    return source_folder
