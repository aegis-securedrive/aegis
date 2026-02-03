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