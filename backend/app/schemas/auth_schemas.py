from pydantic import BaseModel, EmailStr

# Register User
class RegisterUser(BaseModel):
    email: EmailStr
    username: str
    auth_hash: str
    rsa_public_key: str
    rsa_encrypted_private_key: str
    encrypted_root_folder_key: str
    encrypted_shared_folder_key: str

# Login User
class LoginUser(BaseModel):
    email: EmailStr
    auth_hash: str