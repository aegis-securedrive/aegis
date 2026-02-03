from fastapi import APIRouter, Depends, HTTPException, status, Response, BackgroundTasks
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.auth_schemas import RegisterUser, LoginUser
from app.schemas.folder_schemas import FolderBase, UserFolderBase
from app.utils.auth_utils import create_access_token, get_password_hash
from app.services.auth_services import create_new_user, get_user_by_email, authenticate_user
from app.services.folder_services import create_folder, create_user_folder
from app.utils.email_utils import send_welcome_email

router = APIRouter(prefix="/auth", tags=["Authentication Services"])

# Register route
@router.post("/register")
def register(user_data: RegisterUser, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    if get_user_by_email(db, user_data.email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already exists.")
    
    user_data.auth_hash = get_password_hash(user_data.auth_hash)
    new_user = create_new_user(db, user_data)

    root_folder = create_folder(
        db,
        folder_data=FolderBase(name="root", public=False, path="root"),
        creator_id=new_user.id
    )

    create_user_folder(
        db,
        UserFolderBase(
            folder_id=root_folder.id,
            user_id=new_user.id,
            encrypted_folder_key=user_data.encrypted_root_folder_key,
            path=str(root_folder.id).replace("-", "_"),
            readonly=False
        )
    )

    shared_folder = create_folder(
        db,
        folder_data=FolderBase(name="shared", public=False, path="shared"),
        creator_id=new_user.id
    )

    create_user_folder(
        db,
        UserFolderBase(
            folder_id=shared_folder.id,
            user_id=new_user.id,
            encrypted_folder_key=user_data.encrypted_shared_folder_key,
            path=str(shared_folder.id).replace("-", "_"),
            readonly=False
        )
    )
    
    db.commit()

    background_tasks.add_task(send_welcome_email, user_data.email, user_data.username)
    return{
        "status": "success"
    }


# Login Route
@router.post("/login")
def login(login_data: LoginUser, response: Response, db: Session = Depends(get_db)):
    user = authenticate_user(db, login_data.email, login_data.auth_hash)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrent email or password"
        )
    
    access_token = create_access_token(data={"sub": str(user.id)})

    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=43200
    )

    return {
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

@router.post('/logout')
def logout(response: Response):
    response.delete_cookie(
        key='access_token',
        httponly=True,
        secure=True,
        samesite='lax'
    )

    return {'detail': 'Logged out successfully'}