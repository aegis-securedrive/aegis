# Aegis
Aegis is a secure file storage and sharing platform. It applies multiple layers of cryptography to protect files and access to files.
## Public Demo
https://aegisdrive.app/
## Installation
Requires Docker

Requires Environment Variables (template below)

Build and Run (Local):
```bash
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```
Migrate Database: (Ignore if you did not make changes)
```bash
docker compose exec backend alembic revision --autogenerate -m "<message>"
```
Upgrade Database (Required):
```bash
docker compose exec backend alembic upgrade head
```
Close all containers:
```bash
docker-compose -f docker-compose.yml -f docker-compose.dev.yml down
```

Environment Variable Template:
```bash
ENVIRONMENT=development

POSTGRES_USER=username
POSTGRES_PASSWORD=password
POSTGRES_DB=db
DATABASE_URL=postgresql://username:password@db:5432/db

AWS_ACCESS_KEY_ID=<accesskey>
AWS_SECRET_ACCESS_KEY=<secretkey>
S3_BUCKET_NAME=<bucket name>
AWS_REGION=ap-south-1

SECRET_KEY=placeholderkey
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440

VITE_API_URL=http://localhost:8888

MAIL_USERNAME=user@gmail.com
MAIL_PASSWORD=<app-password>
MAIL_FROM=User <user@gmail.com>
MAIL_FROM_NAME=User
MAIL_PORT=587
MAIL_SERVER=smtp.gmail.com

FULL_UPLOAD_SIZE=52428800
PART_UPLOAD_SIZE=10485760
```
## Features
### Frontend
#### Pages
- Landing Page
- Login and Registration Pages
- Main Dashboard Page
- Public File Download Page
- Public Folder Browse and Download Page
#### Cryptography
- Generating Keypair on registration
- Encrypting files on upload
- Decrypting files on download
- Public file and folder sharing workflows (includes key generation, chain of decryptions and encryption)
- Private file and folder sharing workflows

### Backend
- Multiple API endpoints using FastAPI
- Email notifications on registration and receiving files and folders
- Connecting with AWS S3
- Database Models
## Technologies Used
- FastAPI (Backend)
- React (Frontend)
- PostgreSQL (Database)
- Node-Forge + WebCrypto (Cryptography)
- TailwindCSS (CSS Library)
- AWS S3 (File system)
- AWS EC2 (Web Hosting)
- Docker (Testing and Deployment)
- SQLAlchemy (ORM for PostgreSQL)

## Team
[Pranjal Gaur (2024BCS-052)](https://github.com/Pixel-7777)

[Shiv Thanmay (2024IMG-041)](https://github.com/Shiv-th)

[Sridhar Manokaran (2024IMG-045)](https://github.com/sridhar1923)

## Mentor
[Chahat Sagar](https://github.com/chahatsagarmain)

## Screenshots
![alt text](screenshots/landing.png) 
![alt text](screenshots/register.png) 
![alt text](screenshots/dashboard.png)
![alt text](screenshots/share.png)
![alt text](screenshots/publiclink.png) 
![alt text](screenshots/publicfile.png) 

### Pending Features
- Moving/Cut/Copy files and folders
- Collaboration in shared folders
- Zipping and Downloading a folder
