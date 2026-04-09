"""
Email sending helpers.

If SMTP env vars are not configured, password reset links are logged instead.
"""

from __future__ import annotations

import logging
import os
import smtplib
from email.message import EmailMessage

logger = logging.getLogger(__name__)


def _env(name: str, default: str = "") -> str:
    v = os.environ.get(name)
    return v if v is not None else default


def send_password_reset_email(*, to_email: str, reset_link: str) -> None:
    host = _env("SMTP_HOST")
    port = int(_env("SMTP_PORT", "587") or "587")
    user = _env("SMTP_USER")
    password = _env("SMTP_PASS")
    from_email = _env("SMTP_FROM", user or "no-reply@instrunet.local")

    subject = "InstruNet password reset"
    body = f"""You requested a password reset for InstruNet.

Open this link to set a new password:
{reset_link}

If you did not request this, you can ignore this email.
"""

    if not host or not user or not password:
        logger.warning("SMTP not configured; password reset link: %s", reset_link)
        return

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = from_email
    msg["To"] = to_email
    msg.set_content(body)

    with smtplib.SMTP(host, port) as smtp:
        smtp.starttls()
        smtp.login(user, password)
        smtp.send_message(msg)

