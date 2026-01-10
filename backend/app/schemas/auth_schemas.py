from pydantic import BaseModel, EmailStr

class EmailCheck(BaseModel):
    email: EmailStr

class RegisterUser(BaseModel):
    email: EmailStr
    username: str
    auth_hash: str
    rsa_public_key: str
    rsa_encrypted_private_key: str
    rsa_encrypted_folder_key: str

class LoginUser(BaseModel):
    email: EmailStr
    auth_hash: str

