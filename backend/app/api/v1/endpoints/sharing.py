from fastapi import APIRouter, Depends, HTTPException, status, Response, BackgroundTasks
from typing import List
from sqlalchemy.orm import Session
from sqlalchemy import update, or_
from app.core.database import get_db
from app.schemas.share_schemas import (MakeFilePublic, 
                                       SharedItem, SharingOverview, 
                                       PrivateFileShareRequest, 
                                       SubfolderKeyUpdate, 
                                       MakeFolderPublicRequest,
                                       PrivateFolderStartRequest,
                                       PrivateFolderConfirmRequest,
                                       FolderShareItem,
                                       )
from app.core.dependencies import get_current_user
from app.services.share_services import (
    set_file_public_status,
    get_public_assets,
    get_recieved_shares,
    get_sent_shares,
    get_public_file,
    get_recipients_public_keys,
    create_private_shares,
)
from app.services.file_services import verify_file_access as check_file_ownership
from app.services.folder_services import verify_folder_access
from app.models.files import FolderFile
from app.models.users import User
from app.models.shares import Share
from app.models.files import File
from app.models.folders import UserFolder, Folder
from app.utils import s3_utils
from uuid import UUID
from app.utils.s3_utils import get_download_url
from app.utils.email_utils import send_share_notification_email, send_folder_share_notification_email

router = APIRouter(prefix="/share", tags=["Sharing Services"])

@router.get("/me", response_model=SharingOverview)
def get_my_shares(
    db: Session = Depends(get_db), current_user_id: UUID = Depends(get_current_user)
):
    pub_files, pub_folders = get_public_assets(db, current_user_id)
    received = get_recieved_shares(db, current_user_id)
    sent = get_sent_shares(db, current_user_id)

    # 1. Map Public Assets
    public_list = []
    for f in pub_files:
        public_list.append(SharedItem(id=f.id, name=f.file_name, type="file", created_at=f.created_at, is_public=True))
    for uf in pub_folders:
        public_list.append(SharedItem(id=uf.id, name=uf.folder.name, type="folder", created_at=uf.created_at, is_public=True))

    # --- 2. THE FIX: Map Received Assets (DEDUPLICATED) ---
    received_dict = {}
    for s in received:
        item_id = s.file_id if s.file_id else s.folder_id
        # Only add the item if it isn't already in the dictionary
        if item_id not in received_dict:
            item_name = s.folder_file.file_name if s.file_id else s.folder.name
            received_dict[item_id] = SharedItem(
                id=item_id,
                name=item_name,
                type="file" if s.file_id else "folder",
                created_at=s.shared_at,
                wrapped_key=s.wrapped_key,
                owner_username=s.sender.username,
            )
    
    received_list = list(received_dict.values())
    # ------------------------------------------------------

    # 3. Map Sent Assets (DEDUPLICATED - This is the code we added earlier)
    sent_dict = {}
    for s in sent:
        item_id = s.file_id if s.file_id else s.folder_id
        if item_id not in sent_dict:
            item_name = s.folder_file.file_name if s.file_id else s.folder.name
            parent_folder_id = s.folder_file.folder_id if s.file_id else None
            locked_key = s.folder_file.encrypted_file_key if s.file_id else None
            
            sent_dict[item_id] = {
                "id": item_id, "name": item_name, "type": "file" if s.file_id else "folder",
                "created_at": s.shared_at, "recipients": [s.recipient.username],
                "parent_folder_id": parent_folder_id, "locked_key": locked_key
            }
        else:
            if s.recipient.username not in sent_dict[item_id]["recipients"]:
                sent_dict[item_id]["recipients"].append(s.recipient.username)

    sent_list = []
    for item_id, data in sent_dict.items():
        recs = data["recipients"]
        display_name = recs[0] if len(recs) == 1 else (", ".join(recs) if len(recs) <= 3 else f"{len(recs)} Users")
        sent_list.append(SharedItem(
            id=data["id"], name=data["name"], type=data["type"], created_at=data["created_at"],
            owner_username=display_name, folder_id=data["parent_folder_id"], encrypted_folder_key=data["locked_key"]
        ))

    return {
        "public_assets": public_list,
        "received_assets": received_list,
        "sent_assets": sent_list,
    }

# make a file public
@router.post("/make-file-public")
def make_file_public(
    payload: MakeFilePublic,
    db: Session = Depends(get_db),
    current_user_id: UUID = Depends(get_current_user),
):
    file = check_file_ownership(payload.folder_file_id, db, current_user_id)
    if not file:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Access denied"
        )

    set_file_public_status(db, file.id, payload.hash, is_public=True)
    db.commit()

    return {"status": "success"}


# set public file back to private
@router.post("/make-file-private")
def make_file_private(
    payload: MakeFilePublic,
    db: Session = Depends(get_db),
    current_user_id: UUID = Depends(get_current_user),
):
    file = check_file_ownership(payload.folder_file_id, db, current_user_id)
    if not file:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Access denied"
        )

    set_file_public_status(db, file.id, hash=None, is_public=False)
    db.commit()

    return {"status": "success"}


@router.get("/public/download/{folder_file_id}")
def get_public_file_data(
    folder_file_id: UUID,
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user),
):
    folder_file, file_entry = get_public_file(db, folder_file_id)
    url = get_download_url(file_entry.s3_key, folder_file.file_name)

    return {
        "file_name": folder_file.file_name,
        "file_size": file_entry.file_size,
        "download_url": url,
        "public_hash": folder_file.public_encrypted_key_hash,
    }

@router.post("/private/start")
def initiate_private_share(
    payload: PrivateFileShareRequest,
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user)
):
    file_link = check_file_ownership(payload.folder_file_id, db, current_user)
    if not file_link:
        raise HTTPException(status_code=404, detail="File not found")
    
    users = get_recipients_public_keys(db, payload.emails)
    found_emails = [u.email for u in users]
    missing = list(set(payload.emails) - set(found_emails))
    return {
        "recipients": [
            {"id": u.id, "email": u.email, "public_key":    u.rsa_public_key}
            for u in users
        ],
        "not_found": missing
    }

@router.post("/private/confirm")
def confirm_private_share(
    payload: List[dict],
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user)
):
    create_private_shares(db, current_user, payload)
    first_share = payload[0]
    folder_file = db.query(FolderFile).filter(FolderFile.id == first_share['folder_file_id']).first()

    recipients_ids = [s["to_user_id"] for s in payload]
    recipients = db.query(User.email).filter(User.id.in_(recipients_ids)).all()
    recipients_emails = [r.email for r in recipients]
    current_user_username = db.query(User.username).filter(User.id == current_user).scalar()
    db.commit()

    if recipients_emails and folder_file:
        background_tasks.add_task(
            send_share_notification_email,
            recipients_emails,
            current_user_username,
            folder_file.file_name
        )
    return {"status": "success"}


@router.get("/private/download/{file_id}")
async def download_shared_file(
    file_id: UUID,
    db: Session = Depends(get_db),
    current_user_id: UUID = Depends(get_current_user)
):
    # 1. Verify the user has been granted access to this specific file
    share = db.query(Share).filter(
        Share.file_id == file_id,
        Share.to_user_id == current_user_id
    ).first()

    if not share:
        raise HTTPException(
            status_code=404, 
            detail="Shared resource not found or access has been revoked."
        )

    # 2. Get the logical file metadata (for the name)
    folder_file = db.query(FolderFile).filter(FolderFile.id == file_id).first()
    if not folder_file:
        raise HTTPException(status_code=404, detail="Original file no longer exists.")

    # 3. Get the physical file entry (for the S3 key)
    file_entry = db.query(File).filter(File.id == folder_file.file_id).first()
    if not file_entry:
        raise HTTPException(status_code=404, detail="Physical storage missing.")

    # 4. Generate the presigned S3 download URL
    url = s3_utils.get_download_url(file_entry.s3_key, folder_file.file_name)

    # 5. Return the payload for your receiver pipeline
    return {
        "download_url": url,
        "file_name": folder_file.file_name,
        "wrapped_key": share.wrapped_key  # The RSA-encrypted File Key
    }

@router.get("/private/manage/{file_id}")
def get_file_shares(
    file_id: UUID, 
    db: Session = Depends(get_db), 
    current_user: UUID = Depends(get_current_user)
):
    """Gets a list of all users this file is currently shared with."""
    shares = (
        db.query(Share, User.email, User.username)
        .join(User, User.id == Share.to_user_id)
        .filter(Share.file_id == file_id, Share.from_user_id == current_user)
        .all()
    )
    
    return [
        {
            "share_id": share.Share.id,
            "to_user_id": share.Share.to_user_id,
            "email": share.email,
            "username": share.username,
        }
        for share in shares
    ]

@router.delete("/private/revoke/{share_id}")
def revoke_single_share(
    share_id: UUID, 
    db: Session = Depends(get_db), 
    current_user: UUID = Depends(get_current_user)
):
    """Revokes access for a single user."""
    share = db.query(Share).filter(Share.id == share_id, Share.from_user_id == current_user).first()
    if not share:
        raise HTTPException(status_code=404, detail="Share not found")
    
    db.delete(share)
    db.commit()
    return {"status": "success", "detail": "Access revoked."}

@router.delete("/private/revoke-all/{file_id}")
def revoke_all_shares(
    file_id: UUID, 
    db: Session = Depends(get_db), 
    current_user: UUID = Depends(get_current_user)
):
    """Revokes access for everyone the file was shared with."""
    db.query(Share).filter(Share.file_id == file_id, Share.from_user_id == current_user).delete()
    db.commit()
    return {"status": "success", "detail": "All private access revoked."}


@router.get("/{folder_id}/tree")
def get_folder_tree(
    folder_id: UUID,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    # 1. Get the root folder of the tree we want to share
    root_user_folder = db.query(UserFolder).filter(
        UserFolder.folder_id == folder_id,
        UserFolder.user_id == current_user
    ).first()

    if not root_user_folder:
        raise HTTPException(status_code=404, detail="Folder not found")

    target_folder = root_user_folder.folder

    # 2. Fetch the target folder AND all of its descendants in one Ltree query
    # We join the Folder table so we can filter by the Ltree 'path'
    tree_nodes = db.query(UserFolder).join(Folder, UserFolder.folder_id == Folder.id).filter(
        UserFolder.user_id == current_user,
        Folder.path.descendant_of(target_folder.path) # <--- The Ltree magic
    ).all()

    # 3. Flatten it into a simple list for React to process
    flat_tree = []
    for node in tree_nodes:
        flat_tree.append({
            "folder_id": str(node.folder_id),
            "parent_id": str(node.parent_id) if node.parent_id else None,
            "encrypted_folder_key": node.encrypted_folder_key
        })

    return {
        "status": "success",
        "tree": flat_tree
    }


@router.put("/{folder_id}/make-folder-public")
def make_folder_public(
    folder_id: UUID,
    request: MakeFolderPublicRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    root_user_folder = db.query(UserFolder).filter(
        UserFolder.folder_id == folder_id,
        UserFolder.user_id == current_user
    ).first()

    if not root_user_folder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Folder not found')
    
    target_folder = root_user_folder.folder
    root_user_folder.public = True
    root_user_folder.public_folder_key = request.public_folder_key

    for sub in request.subfolders:
        db.query(UserFolder).filter(
            UserFolder.folder_id == sub.folder_id,
            UserFolder.user_id == current_user
        ).update({
            "public_subfolder_key": sub.public_subfolder_key
        })

    db.execute(
        update(UserFolder)
        .where(
            UserFolder.user_id == current_user,
            UserFolder.folder.has(Folder.path.descendant_of(target_folder.path)),
            UserFolder.folder_id != folder_id
        )
        .values(public=True)
    )

    db.execute(
        update(FolderFile)
        .where(
            FolderFile.folder.has(Folder.path.descendant_of(target_folder.path))
        )
        .values(public=True)
    )
    db.commit()
    return {"status": "success"}


@router.put("/{folder_id}/make-folder-private")
def make_folder_private(
    folder_id: UUID,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    # --- THE FIX: Correctly scoped OR clause ---
    root_user_folder = db.query(UserFolder).filter(
        or_(UserFolder.folder_id == folder_id, UserFolder.id == folder_id), 
        UserFolder.user_id == current_user
    ).first()

    if not root_user_folder:
        raise HTTPException(status_code=404, detail="Folder not found")

    target_folder = root_user_folder.folder

    # Destroy the top-level entry point
    root_user_folder.public = False
    root_user_folder.public_folder_key = None

    # Instantly destroy the hierarchical keys and public flags for ALL subfolders
    db.execute(
        update(UserFolder)
        .where(
            UserFolder.user_id == current_user,
            UserFolder.folder.has(Folder.path.descendant_of(target_folder.path)),
            UserFolder.folder_id != folder_id
        )
        .values(
            public=False,
            public_subfolder_key=None 
        )
    )
    
    # Cascade 'public=False' to all files
    db.execute(
        update(FolderFile)
        .where(
            FolderFile.folder.has(Folder.path.descendant_of(target_folder.path))
        )
        .values(public=False)
    )

    db.commit()
    return {"status": "success", "message": "Public access completely revoked."}

@router.get("/public/folders/{folder_id}")
def get_public_folder_contents(folder_id: str, db: Session = Depends(get_db)):
    # 1. Find the requested folder (must be public)
    target_folder = db.query(UserFolder, Folder).join(Folder, Folder.id == UserFolder.folder_id).filter(
        or_(UserFolder.folder_id == folder_id, UserFolder.id == folder_id),
        UserFolder.public == True
    ).first()

    if not target_folder:
        raise HTTPException(status_code=404, detail="Folder not found or access revoked.")

    uf, f = target_folder

    # 2. Get public subfolders
    subfolders_data = db.query(UserFolder, Folder).join(Folder, Folder.id == UserFolder.folder_id).filter(
        UserFolder.parent_id == uf.folder_id,
        UserFolder.public == True
    ).all()

    subfolders_list = [{
        "id": sub_uf.id,
        "folder_id": sub_uf.folder_id,
        "name": sub_f.name,
        "public_subfolder_key": sub_uf.public_subfolder_key,
        "created_at": sub_uf.created_at
    } for sub_uf, sub_f in subfolders_data]

    # 3. Get public files
    files_data = db.query(FolderFile).filter(
        FolderFile.folder_id == uf.folder_id,
        FolderFile.public == True
    ).all()

    files_list = []
    for file in files_data:
        # ---> THE S3 PRESIGNED URL FIX <---
        # Fetch the physical file entry to get the secure s3_key
        file_entry = db.query(File).filter(File.id == file.file_id).first()
        download_url = None
        
        if file_entry:
            # Generate the dynamic, expiring S3 URL on the fly
            download_url = s3_utils.get_download_url(file_entry.s3_key, file.file_name)

        files_list.append({
            "id": file.id,
            "folder_file_id": file.id,
            "name": file.file_name,
            "size": file.file_meta.file_size if file.file_meta else 0,
            "encrypted_file_key": file.encrypted_file_key, 
            "download_url": download_url, # Now it's a fresh, working S3 link!
            "created_at": file.created_at
        })

    return {
        "folder": {
            "id": uf.id,
            "folder_id": uf.folder_id,
            "name": f.name,
            "public_folder_key": uf.public_folder_key,
            "public_subfolder_key": uf.public_subfolder_key
        },
        "subfolders": subfolders_list,
        "files": files_list
    }


@router.post("/private/folder/start")
def initiate_private_folder_share(
    payload: PrivateFolderStartRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    folder, user_folder = verify_folder_access(db, current_user, payload.folder_id)

    subfolders = db.query(UserFolder, Folder).join(Folder, Folder.id == UserFolder.folder_id).filter(
        UserFolder.user_id == current_user,
        Folder.path.descendant_of(folder.path),
        Folder.id != folder.id
    ).all()

    subfolder_data = [
        {
            "user_folder_id": uf.id,
            "folder_id": uf.folder_id,
            "parent_id": uf.parent_id,
            "encrypted_folder_key": uf.encrypted_folder_key,
            "public_subfolder_key": uf.public_subfolder_key
        } for uf, f in subfolders
    ]

    users = db.query(User).filter(User.email.in_(payload.emails)).all()
    found_emails = [u.email for u in users]
    missing = list(set(payload.emails) - set(found_emails))

    return {
        "folder": {
            "id": user_folder.id,
            "folder_id": folder.id,
            "encrypted_folder_key": user_folder.encrypted_folder_key
        },
        "subfolders": subfolder_data,
        "recipients": [
            {"id": u.id, "email": u.email, "public_key": u.rsa_public_key}
            for u in users
        ],
        "not_found": missing
    }


@router.post("/private/folder/confirm")
def confirm_private_folder_share(
    payload: PrivateFolderConfirmRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user)
):
    # 1. Safer ORM-based update (No 'from sqlalchemy import update' needed)
    # 1. Safer ORM-based update
    for update_data in payload.subfolder_updates:
        uf = db.query(UserFolder).filter(
            UserFolder.folder_id == update_data.folder_id,  # <--- CHANGED THIS LINE
            UserFolder.user_id == current_user
        ).first()
        
        if uf:
            uf.public_subfolder_key = update_data.public_subfolder_key

    # 2. Prevent Unique Constraint Crashes
    # Find users who already have a share record for this folder
    existing_shares = db.query(Share.to_user_id).filter(
        Share.folder_id == payload.folder_id,
        Share.from_user_id == current_user
    ).all()
    existing_user_ids = {s[0] for s in existing_shares}

    # 3. Only create new shares for users who don't already have one
    new_shares = []
    for share_item in payload.shares:
        if share_item.to_user_id not in existing_user_ids:
            share = Share(
                folder_id=payload.folder_id,
                from_user_id=current_user,
                to_user_id=share_item.to_user_id,
                wrapped_key=share_item.wrapped_key,
                readonly=True
            )
            new_shares.append(share)
    
    if new_shares:
        db.add_all(new_shares)

    # 4. Prepare Email Data
    folder = db.query(Folder).filter(Folder.id == payload.folder_id).first()
    recipients_ids = [s.to_user_id for s in payload.shares if s.to_user_id not in existing_user_ids]
    
    if recipients_ids and folder:
        recipients = db.query(User.email).filter(User.id.in_(recipients_ids)).all()
        current_user_username = db.query(User.username).filter(User.id == current_user).scalar()

        background_tasks.add_task(
            send_folder_share_notification_email,
            [r.email for r in recipients],
            current_user_username,
            folder.name
        )

    db.commit()
    return {"status": "success"}

@router.get("/private/folder/{folder_id}/manage")
def manage_private_folder_shares(
    folder_id: UUID,
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user)
):
    verify_folder_access(db, current_user, folder_id)

    shares = db.query(Share, User).join(User, User.id == Share.to_user_id).filter(
        Share.folder_id == folder_id,
        Share.from_user_id == current_user,
    ).all()

    return {
        "shares": [
            {
                "share_id": share.id,
                "user_id": user.id,
                "email": user.email,
                "username": user.username,
                "shared_at": share.shared_at
            } for share, user in shares
        ]
    }


@router.delete("/private/folder/revoke/{share_id}")
def revoke_private_folder_share(
    share_id: UUID,
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user)
):
    share = db.query(Share).filter(Share.id == share_id, Share.from_user_id == current_user).first()
    if not share:
        raise HTTPException(status_code=404, detail="Share record not found")
    
    db.delete(share)
    db.commit()
    return {"status": "success"}

@router.delete("/private/folder/{folder_id}/revoke-all")
def revoke_all_private_folder_shares(
    folder_id: UUID,
    db: Session = Depends(get_db),
    current_user: UUID = Depends(get_current_user)
):
    verify_folder_access(db, current_user, folder_id)
    
    db.query(Share).filter(
        Share.folder_id == folder_id, 
        Share.from_user_id == current_user
    ).delete()
    
    db.commit()
    return {"status": "success"}