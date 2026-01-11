from sqlalchemy.orm import Session
from app.models import User
from app.schemas.auth_schemas import RegisterUser
from app.utils.auth_utils import verify_password

# check if email exists
def get_user_by_email(db: Session, email: str):
    return db.query(User).filter(User.email == email).first()

# creating new user on sign up
def create_new_user(db: Session, user_data: RegisterUser):
    db_user = User(
        email=user_data.email,
        username=user_data.username,
        auth_hash=user_data.auth_hash,
        rsa_public_key=user_data.rsa_public_key,
        rsa_encrypted_private_key=user_data.rsa_encrypted_private_key
    )

    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

# authenticate user on login
def authenticate_user(db: Session, email: str, auth_hash: str):
    user = get_user_by_email(db, email)
    if not user:
        return False
    
    if not verify_password(auth_hash, user.auth_hash):
        return False
    
    return user