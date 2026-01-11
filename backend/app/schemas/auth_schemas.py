from pydantic import BaseModel, EmailStr

# Checking Email
class EmailCheck(BaseModel):
    email: EmailStr

# Register User
class RegisterUser(BaseModel):
    email: EmailStr
    username: str
    auth_hash: str
    rsa_public_key: str
    rsa_encrypted_private_key: str
    rsa_encrypted_folder_key: str

# Login User
class LoginUser(BaseModel):
    email: EmailStr
    auth_hash: str