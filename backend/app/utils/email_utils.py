from pathlib import Path
from fastapi_mail import FastMail, MessageSchema, MessageType # type: ignore
from app.core.dependencies import mail_config, BASE_DIR

async def send_welcome_email(email_to: str, username: str):
    subject = f"Welcome to Aegis {username}!"
    
    # Construct the absolute path
    logo_path = Path(BASE_DIR) / "app" / "utils" / "templates" / "static" / "aegislogo.png"
    
    message = MessageSchema(
        subject=subject,
        recipients=[email_to],
        template_body={"username": username},
        subtype=MessageType.html,
        attachments=[   
            {
                "file": str(logo_path),
                "headers": {
                    "Content-ID": "<aegislogo.png>",
                    "Content-Disposition": 'inline; filename="aegislogo.png"',
                },
                "mime_type": "image",
                "mime_subtype": "png",
            }
        ],
    )

    fm = FastMail(mail_config)
    await fm.send_message(message, template_name="registration_mail.html")

async def send_share_notification_email(recipients: list[str], sender_name: str, file_name: str):
    subject = f"{sender_name} shared a file on Aegis"
    logo_path = Path(BASE_DIR) / "app" / "utils" / "templates" / "static" / "aegislogo.png"
    
    message = MessageSchema(
        subject=subject,
        recipients=recipients, # FastAPI Mail handles a list of strings
        template_body={
            "sender_name": sender_name,
            "file_name": file_name
        },
        subtype=MessageType.html,
        attachments=[{
            "file": str(logo_path),
            "headers": {
                "Content-ID": "<aegislogo.png>",
                "Content-Disposition": 'inline; filename="aegislogo.png"',
            },
            "mime_type": "image",
            "mime_subtype": "png",
        }],
    )

    fm = FastMail(mail_config)
    await fm.send_message(message, template_name="share_notification.html")
    

async def send_folder_share_notification_email(recipients: list[str], sender_name: str, folder_name: str):
    subject = f"{sender_name} shared a folder on Aegis"
    logo_path = Path(BASE_DIR) / "app" / "utils" / "templates" / "static" / "aegislogo.png"
    
    message = MessageSchema(
        subject=subject,
        recipients=recipients,
        template_body={
            "sender_name": sender_name,
            "folder_name": folder_name  # Passes the folder name to the template
        },
        subtype=MessageType.html,
        attachments=[{
            "file": str(logo_path),
            "headers": {
                "Content-ID": "<aegislogo.png>",
                "Content-Disposition": 'inline; filename="aegislogo.png"',
            },
            "mime_type": "image",
            "mime_subtype": "png",
        }],
    )

    fm = FastMail(mail_config)
    await fm.send_message(message, template_name="folder_share_notification.html")