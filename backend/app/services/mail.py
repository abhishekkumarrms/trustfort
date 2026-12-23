import smtplib
from email.message import EmailMessage

from ..core.config import get_settings


def enabled() -> bool:
    s = get_settings()
    return bool(s.smtp_host and s.mail_from and s.enquiry_recipients)


def send(subject: str, body: str, reply_to: str = "") -> None:
    s = get_settings()
    message = EmailMessage()
    message["Subject"] = " ".join(subject.split())
    message["From"] = s.mail_from
    message["To"] = ", ".join(r.strip() for r in s.enquiry_recipients.split(",") if r.strip())
    if reply_to:
        message["Reply-To"] = reply_to
    message.set_content(body)
    with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=30) as smtp:
        if s.smtp_starttls:
            smtp.starttls()
        if s.smtp_username:
            smtp.login(s.smtp_username, s.smtp_password.get_secret_value())
        smtp.send_message(message)
