from sqlalchemy.orm import Session
from app.models import User, Folder, UserFolder, File, Share, FolderFile
from app.schemas.folder_schemas import FolderContents, UserFolderRead
from app.schemas.file_schemas import FolderFileRead
from app.utils.folder_utils import generate_ltree_path
from uuid import UUID, uuid4
from sqlalchemy_utils import Ltree
from sqlalchemy import select, exists, text
from fastapi import HTTPException, status
from typing import Optional


def verify_folder_access(db: Session, user_id: UUID, folder_id: UUID):
    # Check if the physical folder exists
    folder = db.query(Folder).filter(Folder.id == folder_id).first()
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")

    # 1. Does the user OWN this exact folder?
    # (Removed ancestor_of to prevent Ltree path collisions between different users' "root" folders)
    user_folder = (
        db.query(UserFolder)
        .filter(
            UserFolder.user_id == user_id,
            UserFolder.folder_id == folder_id,
        )
        .first()
    )

    if user_folder:
        return folder, user_folder

    # 2. Does the user have a SHARE record for this folder (or one of its ancestors)?
    has_share = (
        db.query(Share)
        .join(Folder, Folder.id == Share.folder_id)
        .filter(
            Share.to_user_id == user_id,
            Folder.path.ancestor_of(folder.path),
        )
        .first()
    )

    if has_share:
        # User is a recipient! Return the ORIGINAL OWNER'S UserFolder record 
        owner_user_folder = (
            db.query(UserFolder)
            .filter(
                UserFolder.user_id == has_share.from_user_id,
                UserFolder.folder_id == folder_id,
            )
            .first()
        )
        return folder, owner_user_folder

    # 3. If they don't own it and it hasn't been shared with them
    raise HTTPException(status_code=404, detail="Folder not found or access denied")

def create_folder(
    db: Session,
    folder_name: str,
    user_id: UUID,
    parent_folder: Folder,
):
    if parent_folder:
        parent_path = parent_folder.path
    else:
        parent_path = ""

    new_id = uuid4()

    if parent_path:
        path_str = generate_ltree_path(str(new_id), str(parent_path))
        path = Ltree(path_str)
    else:
        path = Ltree(folder_name)

    new_folder = Folder(
        id=new_id,
        name=folder_name,
        created_by=user_id,
        path=path,
    )

    db.add(new_folder)
    db.flush()

    return new_folder


def create_user_folder(
    db: Session,
    folder_id: UUID,
    user_id: UUID,
    encrypted_folder_key: str,
    readonly: bool,
    public: bool,
    parent_folder_id: Optional[UUID] = None,
):
    new_user_folder = UserFolder(
        folder_id=folder_id,
        user_id=user_id,
        parent_id=parent_folder_id if parent_folder_id else None,
        encrypted_folder_key=encrypted_folder_key,
        readonly=readonly,
        public=public,
    )

    db.add(new_user_folder)
    db.flush()

    return new_user_folder


def create_new_folder(
    db,
    folder_name,
    user_id,
    encrypted_key,
    parent_folder_id=None,
    readonly=False,
    is_public=False,
):
    parent_folder = None
    if parent_folder_id:
        parent_folder, _ = verify_folder_access(db, user_id, parent_folder_id)
    folder = create_folder(
        db, folder_name, user_id, parent_folder if parent_folder else None
    )

    user_folder = create_user_folder(
        db=db,
        folder_id=folder.id,
        user_id=user_id,
        encrypted_folder_key=encrypted_key,
        readonly=readonly,
        public=is_public,
        parent_folder_id=parent_folder.id if parent_folder else None,
    )

    return folder, user_folder


def get_user_root_folders(db: Session, user_id: UUID):
    return (
        db.query(UserFolder)
        .filter(UserFolder.user_id == user_id, UserFolder.parent_id == None)
        .all()
    )


def get_login_root_folder(db: Session, user_id: UUID):
    return (
        db.query(UserFolder)
        .join(Folder, Folder.id == UserFolder.folder_id)
        .filter(
            UserFolder.user_id == user_id,
            UserFolder.parent_id == None,
            Folder.name == "root",
        )
        .first()
    )


def get_shared_folders_for_login(db: Session, user_id: UUID):
    shares = (
        db.query(Share)
        .filter(Share.to_user_id == user_id, Share.folder_id != None)
        .all()
    )

    shared_folders = []
    for share in shares:
        folder = db.query(Folder).filter(Folder.id == share.folder_id).first()
        if folder:
            shared_folders.append(
                UserFolderRead(
                    id=uuid4(),
                    folder_id=folder.id,
                    user_id=user_id,
                    encrypted_folder_key=share.wrapped_key,
                    parent_id=None,
                    public=False,
                    readonly=share.readonly,
                    name=folder.name,
                    created_at=share.shared_at,
                    path=str(folder.path),
                )
            )
    return shared_folders


def get_all_folders(db: Session, user_id: UUID):
    return db.query(UserFolder).filter(UserFolder.user_id == user_id).all()


def get_folder_contents(db: Session, folder_id: UUID, user_id: UUID):
    # This successfully checks the Share table and returns the OWNER's UserFolder record
    folder, current_user_folder = verify_folder_access(db, user_id, folder_id)

    subfolders_list = []
    if current_user_folder:
        target_owner_id = current_user_folder.user_id  # <--- THIS IS THE FIX
        
        # 1. Fetch Subfolders using the OWNER's ID
        subfolders_data = (
            db.query(UserFolder, Folder)
            .join(Folder, Folder.id == UserFolder.folder_id)
            .filter(
                UserFolder.user_id == target_owner_id, # <--- Uses owner ID
                UserFolder.parent_id == folder_id,
            )
            .all()
        )
        for uf, f in subfolders_data:
            subfolders_list.append(
                UserFolderRead(
                    id=uf.id,
                    folder_id=uf.folder_id,
                    user_id=uf.user_id,
                    encrypted_folder_key=uf.encrypted_folder_key,
                    parent_id=uf.parent_id,
                    public=uf.public,
                    readonly=uf.readonly,
                    name=f.name,
                    created_at=uf.created_at,
                    path=str(f.path),
                    public_subfolder_key=uf.public_subfolder_key,
                )
            )

    # 2. Fetch Files (Files are tied to the physical folder, so no user_id change needed)
    files_data = folder.files
    files_list = []
    for f in files_data:
        files_list.append(
            FolderFileRead(
                id=f.id,
                folder_file_id=f.id,
                name=f.file_name,
                size=f.file_meta.file_size if f.file_meta else 0,
                created_at=f.created_at,
                encrypted_folder_key=f.encrypted_file_key, # Changed from encrypted_folder_key to file_key!
                public=f.public,
                public_encrypted_key_hash=f.public_encrypted_key_hash,
            )
        )

    return FolderContents(folders=subfolders_list, files=files_list)


def rename_folder(db: Session, user_id: UUID, folder_id: UUID, new_name: str):
    folder, _ = verify_folder_access(db, user_id, folder_id)
    folder.name = new_name
    db.add(folder)
    db.flush()
    return folder


def delete_folder(db: Session, user_id: UUID, folder_id: UUID):
    folder, _ = verify_folder_access(db, user_id, folder_id)
    db.delete(folder)


def move_folder(
    db: Session, user_id: UUID, folder_id: UUID, target_parent_folder_id: UUID
):
    folder, user_folder = verify_folder_access(db, user_id, folder_id)
    if not user_folder.parent_id:
        raise HTTPException(
            status_code=400,
            detail="Cannot move root folders",
        )

    parent_folder, parent_user_folder = verify_folder_access(
        db, user_id, target_parent_folder_id
    )

    if folder.id == parent_folder.id:
        raise HTTPException(
            status_code=400,
            detail="Cannot move folder into itself",
        )

    if user_folder.parent_id == parent_folder.id:
        raise HTTPException(
            status_code=400,
            detail="Folder already in this location",
        )

    new_parent_path = parent_folder.path
    old_path = folder.path

    if parent_folder.path.descendant_of(old_path):
        raise HTTPException(
            status_code=400,
            detail="Cannot move folder into its own child",
        )

    new_path = generate_ltree_path(str(folder.id), new_parent_path)

    db.execute(
    text("""
        UPDATE folders
        SET path =
            CASE
                WHEN path = CAST(:old_prefix AS ltree)
                THEN CAST(:new_prefix AS ltree)
                ELSE
                    CAST(:new_prefix AS ltree) ||
                    subpath(path, nlevel(CAST(:old_prefix AS ltree)))
            END
        WHERE path <@ CAST(:old_prefix AS ltree)
    """),
    {
        "new_prefix": str(new_path),
        "old_prefix": str(old_path),
    },
)


    user_folder.parent_id = parent_folder.id
    db.add(user_folder)
    db.flush()

    return folder