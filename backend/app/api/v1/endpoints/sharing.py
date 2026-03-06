from fastapi import APIRouter, Depends, HTTPException, status, Response, BackgroundTasks
from typing import List
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.share_schemas import MakeFilePublic, SharedItem, SharingOverview, PrivateFileShareRequest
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
from app.models.files import FolderFile
from app.models.users import User
from app.models.shares import Share
from app.models.files import File
from app.utils import s3_utils
from uuid import UUID
from app.utils.s3_utils import get_download_url
from app.utils.email_utils import send_share_notification_email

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
        public_list.append(
            SharedItem(
                id=f.id,
                name=f.file_name,
                type="file",
                created_at=f.created_at,
                is_public=True,
            )
        )

    for uf in pub_folders:
        # ACCESS FOLDER NAME VIA RELATIONSHIP
        public_list.append(
            SharedItem(
                id=uf.id,
                name=uf.folder.name,
                type="folder",
                created_at=uf.created_at,
                is_public=True,
            )
        )

    # 2. Map Received Assets safely
    received_list = []
    for s in received:
        # Determine name safely
        item_name = s.folder_file.file_name if s.file_id else s.folder.name
        item_id = s.file_id if s.file_id else s.folder_id

        received_list.append(
            SharedItem(
                id=item_id,
                name=item_name,
                type="file" if s.file_id else "folder",
                created_at=s.shared_at,
                wrapped_key=s.wrapped_key,
                owner_username=s.sender.username,
            )
        )

    # 3. Map Sent Assets safely
    sent_list = []
    for s in sent:
        item_name = s.folder_file.file_name if s.file_id else s.folder.name
        item_id = s.file_id if s.file_id else s.folder_id
        
        # --- ADD THIS LOGIC ---
        # Get the ID of the folder where this file actually lives
        parent_folder_id = s.folder_file.folder_id if s.file_id else None
        
        # Get the file's locked key (Fallback to folder key if sharing a folder)
        locked_key = s.folder_file.encrypted_file_key if s.file_id else None
        # ----------------------

        sent_list.append(
            SharedItem(
                id=item_id,
                name=item_name,
                type="file" if s.file_id else "folder",
                created_at=s.shared_at,
                owner_username=s.recipient.username,
                
                folder_id=parent_folder_id,
            
                encrypted_folder_key=locked_key 
            )
        )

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