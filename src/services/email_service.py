"""
Email Service for sending OTP and notifications to farmers.
Strictly sends real emails via SMTP (e.g. Gmail).
"""

import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Tuple
from src.core.config import settings
from src.core.logging import get_logger

logger = get_logger("email_service")


class EmailService:
    @property
    def smtp_host(self) -> str:
        return settings.SMTP_HOST

    @property
    def smtp_port(self) -> int:
        return settings.SMTP_PORT

    @property
    def smtp_user(self) -> str:
        return settings.SMTP_USER or ""

    @property
    def smtp_password(self) -> str:
        return settings.SMTP_PASSWORD or ""

    @property
    def from_email(self) -> str:
        return settings.SMTP_FROM_EMAIL or settings.SMTP_USER or "noreply@farmanything.ai"

    @property
    def use_tls(self) -> bool:
        return settings.SMTP_TLS

    def is_smtp_configured(self) -> bool:
        """Returns True if user has configured valid SMTP credentials."""
        return bool(self.smtp_user and self.smtp_password)

    def send_otp_email(self, to_email: str, otp_code: str, farmer_name: str = "Farmer") -> Tuple[bool, str]:
        """
        Sends a 6-digit OTP email to the recipient.
        Strict: fails if SMTP is not configured or if sending fails.
        """
        if not self.is_smtp_configured():
            logger.error("SMTP credentials (SMTP_USER / SMTP_PASSWORD) are not configured in .env.")
            return False, "SMTP server is not configured in .env. Please set SMTP_USER and SMTP_PASSWORD in farmanything/.env to enable real email OTP delivery."

        subject = f"Your Login Code: {otp_code} - Kisan AI Assistant"
        
        html_body = f"""
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body {{ font-family: Arial, sans-serif; background-color: #f4fbf7; margin: 0; padding: 20px; }}
            .card {{ max-width: 480px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e1efe6; padding: 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }}
            .header {{ text-align: center; margin-bottom: 24px; }}
            .brand {{ color: #047857; font-size: 22px; font-weight: bold; letter-spacing: -0.5px; }}
            .subtitle {{ color: #6b7280; font-size: 13px; margin-top: 4px; }}
            .otp-box {{ background: #ecfdf5; border: 2px dashed #059669; border-radius: 8px; text-align: center; padding: 18px; margin: 24px 0; }}
            .otp-code {{ font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #065f46; margin: 0; }}
            .info {{ font-size: 14px; color: #374151; line-height: 1.6; }}
            .footer {{ margin-top: 28px; text-align: center; font-size: 12px; color: #9ca3af; border-top: 1px solid #f3f4f6; padding-top: 16px; }}
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <div class="brand">🌾 KISAN AI ASSISTANT</div>
              <div class="subtitle">Sampurn Kisan Agricultural Intelligence</div>
            </div>
            <p class="info">Namaste <strong>{farmer_name}</strong>,</p>
            <p class="info">Use the following One-Time Password (OTP) to log in to your account. This code is valid for <strong>10 minutes</strong>:</p>
            <div class="otp-box">
              <div class="otp-code">{otp_code}</div>
            </div>
            <p class="info" style="font-size: 12px; color: #6b7280;">If you did not request this login code, please ignore this email.</p>
            <div class="footer">
              FarmAnything 2.0 • Empowering Indian Farmers with AI
            </div>
          </div>
        </body>
        </html>
        """

        text_body = (
            f"Namaste {farmer_name},\n\n"
            f"Your OTP code for Kisan AI Assistant is: {otp_code}\n\n"
            f"This code will expire in 10 minutes. Do not share it with anyone."
        )

        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = f"Kisan AI Sahayak <{self.from_email}>"
            msg["To"] = to_email

            msg.attach(MIMEText(text_body, "plain"))
            msg.attach(MIMEText(html_body, "html"))

            with smtplib.SMTP(self.smtp_host, self.smtp_port, timeout=12) as server:
                if self.use_tls:
                    server.starttls()
                server.login(self.smtp_user, self.smtp_password)
                server.sendmail(self.from_email, [to_email], msg.as_string())

            logger.info(f"Real OTP email successfully delivered to {to_email}")
            return True, f"OTP successfully delivered to {to_email}."
        except Exception as e:
            logger.error(f"Failed to send OTP email to {to_email}: {e}")
            return False, f"Email delivery failed: {str(e)}"


email_service = EmailService()
