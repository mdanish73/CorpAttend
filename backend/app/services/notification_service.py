"""
Notification service
  - send_email_with_attachment : SMTP email with CSV attachment
  - send_whatsapp_message      : Twilio WhatsApp API
  - build_attendance_csv       : creates in-memory CSV bytes
"""
import os
import csv
import io
import smtplib
import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.base import MIMEBase
from email import encoders
from datetime import datetime, date, timedelta
from typing import List, Any

import sys
from dotenv import load_dotenv

if hasattr(sys, '_MEIPASS'):
    load_dotenv(os.path.join(sys._MEIPASS, '.env'))
else:
    load_dotenv()
logger = logging.getLogger(__name__)

# ── Config from .env ──────────────────────────────────────────────────────────
ADMIN_EMAIL        = os.getenv("ADMIN_EMAIL", "")
SMTP_HOST          = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT          = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER          = os.getenv("SMTP_USER", "")
SMTP_PASSWORD      = os.getenv("SMTP_PASSWORD", "")

TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN  = os.getenv("TWILIO_AUTH_TOKEN", "")
TWILIO_WHATSAPP_FROM = os.getenv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886")  # Twilio sandbox


# ── CSV builder ───────────────────────────────────────────────────────────────

def build_attendance_csv(records: List[Any]) -> bytes:
    """
    records: list of dicts with keys:
      employee_id, full_name, department, work_date,
      check_in_time, check_out_time, status
    """
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=[
        "Employee ID", "Full Name", "Department", "Date",
        "Check-In Time", "Check-Out Time", "Status"
    ])
    writer.writeheader()
    for r in records:
        writer.writerow({
            "Employee ID":    r.get("employee_id", ""),
            "Full Name":      r.get("full_name", ""),
            "Department":     r.get("department", ""),
            "Date":           str(r.get("work_date", "")),
            "Check-In Time":  str(r.get("check_in_time", "")) if r.get("check_in_time") else "",
            "Check-Out Time": str(r.get("check_out_time", "")) if r.get("check_out_time") else "",
            "Status":         r.get("status", ""),
        })
    return output.getvalue().encode("utf-8")


# ── Email ─────────────────────────────────────────────────────────────────────
def send_email_with_csv(
    subject: str,
    body: str,
    csv_bytes: bytes,
    filename: str,
    recipient: str = ""
) -> bool:
    recipient = recipient or ADMIN_EMAIL
    if not all([SMTP_USER, SMTP_PASSWORD, recipient]):
        logger.warning("Email not configured. Set ADMIN_EMAIL, SMTP_USER, SMTP_PASSWORD in .env")
        return False
    try:
        msg = MIMEMultipart()
        msg["From"]    = SMTP_USER
        msg["To"]      = recipient
        msg["Subject"] = subject
        msg.attach(MIMEText(body, "plain"))

        part = MIMEBase("application", "octet-stream")
        part.set_payload(csv_bytes)
        encoders.encode_base64(part)
        part.add_header("Content-Disposition", f'attachment; filename="{filename}"')
        msg.attach(part)

        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(msg)

        logger.info(f"Email sent to {recipient}: {subject}")
        return True
    except Exception as e:
        logger.error(f"Failed to send email: {e}")
        return False


# ── WhatsApp ──────────────────────────────────────────────────────────────────

def send_whatsapp_message(to_number: str, message: str) -> bool:
    """
    Sends a WhatsApp message via Twilio.
    to_number should be in E.164 format, e.g. +923001234567
    """
    if not all([TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, to_number]):
        logger.warning(f"WhatsApp not configured or no number for user. Skipping.")
        return False
    try:
        from twilio.rest import Client
        client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
        client.messages.create(
            body=message,
            from_=TWILIO_WHATSAPP_FROM,
            to=f"whatsapp:{to_number}"
        )
        logger.info(f"WhatsApp sent to {to_number}")
        return True
    except Exception as e:
        logger.error(f"WhatsApp failed for {to_number}: {e}")
        return False


def build_daily_attendance_message(full_name: str, work_date: date,
                                    check_in: datetime | None,
                                    check_out: datetime | None,
                                    status: str) -> str:
    ci = check_in.strftime("%I:%M %p") if check_in else "—"
    co = check_out.strftime("%I:%M %p") if check_out else "—"
    return (
        f"🏢 *Corporate Attendance Summary*\n"
        f"📅 Date: {work_date.strftime('%d %b %Y')}\n"
        f"👤 Employee: {full_name}\n"
        f"✅ Check-In:  {ci}\n"
        f"🚪 Check-Out: {co}\n"
        f"📊 Status:    {status}\n\n"
        f"_This is an automated message from your HR system._"
    )
