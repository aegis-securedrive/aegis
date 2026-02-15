from fastapi import APIRouter, Depends, HTTPException, status, Response, BackgroundTasks
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.share_schemas import MakeFilePublic, SharedItem, SharingOverview
from app.core.dependencies import get_current_user
from app.services.share_services import (
    set_file_public_status,
    get_public_assets,
    get_recieved_shares,
    get_sent_shares,
    get_public_file,
)
from app.services.file_services import verify_file_access as check_file_ownership
from uuid import UUID
from app.utils.s3_utils import get_download_url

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

        sent_list.append(
            SharedItem(
                id=item_id,
                name=item_name,
                type="file" if s.file_id else "folder",
                created_at=s.shared_at,
                owner_username=s.recipient.username,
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
    file = check_file_ownership(db, payload.folder_file_id, current_user_id)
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
    file = check_file_ownership(db, payload.folder_file_id, current_user_id)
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
