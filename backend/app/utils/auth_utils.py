import jwt
from datetime import timezone, datetime, timedelta
from app.core.config import settings
from passlib.context import CryptContext

SECRET_KEY = settings.SECRET_KEY
ALGORITHM = settings.ALGORITHM
ACCESS_TOKEN_EXPIRE_MINUTES = settings.ACCESS_TOKEN_EXPIRE_MINUTES

# Creating JWT Token
def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({'exp': expire})

    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


# Hash password in backend (double hash)
password_context = CryptContext(schemes=["argon2"])

def get_password_hash(password: str):
    return password_context.hash(password)

# Check password during login
def verify_password(password: str, hashed_password: str):
    return password_context.verify(password, hashed_password)