from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.auth_schemas import RegisterUser, LoginUser, EmailCheck
from app.schemas.folder_schemas import FolderBase, UserFolderBase
from app.utils.auth_utils import verify_token, create_access_token, get_password_hash
from app.services.auth_services import create_new_user, get_user_by_email, authenticate_user
from app.services.folder_services import create_folder, create_user_folder

router = APIRouter(prefix="/auth", tags=["Authentication"])

# Register route
@router.post("/register")
def register(user_data: RegisterUser, db: Session = Depends(get_db)):
    if get_user_by_email(db, user_data.email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already exists.")
    
    user_data.auth_hash = get_password_hash(user_data.auth_hash)
    new_user = create_new_user(db, user_data)

    root_folder = create_folder(
        db,
        folder_data=FolderBase(name="root", public=False),
        creator_id=new_user.id
    )

    user_folder = create_user_folder(
        db,
        UserFolderBase(
            folder_id=root_folder.id,
            user_id=new_user.id,
            encrypted_folder_key=user_data.rsa_encrypted_folder_key,
            path="root",
            readonly=False
        )
    )

    db.commit()
    return{
        "status": "success"
    }


# Login Route
@router.post("/login")
def login(login_data: LoginUser, db: Session = Depends(get_db)):
    user = authenticate_user(db, login_data.email, login_data.auth_hash)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrent email or password"
        )
    
    access_token = create_access_token(data={"sub": str(user.id)})

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email
        },
        "keys": {
            "rsa_public_key": user.rsa_public_key,
            "rsa_encrypted_private_key": user.rsa_encrypted_private_key
        }
    }