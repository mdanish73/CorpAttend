"""
Scheduler: runs daily at 7 PM to send WhatsApp notifications
to every employee about their attendance for the day.
"""
import logging
from datetime import date
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlmodel import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker

logger = logging.getLogger(__name__)
scheduler = AsyncIOScheduler()


async def _send_daily_whatsapp(engine):
    from app.models.database import User, Attendance
    from app.services.notification_service import send_whatsapp_message, build_daily_attendance_message

    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    today = date.today()

    async with async_session() as session:
        # Fetch all users with mobile numbers
        stmt = select(User).where(User.mobile_number.isnot(None))
        result = await session.execute(stmt)
        users = result.scalars().all()

        for user in users:
            # Get today's attendance
            att_stmt = select(Attendance).where(
                Attendance.user_id == user.id,
                Attendance.work_date == today
            )
            att_result = await session.execute(att_stmt)
            attendance = att_result.scalar_one_or_none()

            if attendance:
                message = build_daily_attendance_message(
                    full_name=user.full_name,
                    work_date=attendance.work_date,
                    check_in=attendance.check_in_time,
                    check_out=attendance.check_out_time,
                    status=attendance.status
                )
            else:
                from app.services.notification_service import build_daily_attendance_message
                message = (
                    f"🏢 *Corporate Attendance Summary*\n"
                    f"📅 Date: {today.strftime('%d %b %Y')}\n"
                    f"👤 Employee: {user.full_name}\n"
                    f"⚠️ Status: *Absent / Not Recorded*\n\n"
                    f"_Please contact HR if this is incorrect._"
                )

            send_whatsapp_message(user.mobile_number, message)
            logger.info(f"WhatsApp notification dispatched for {user.full_name}")


def start_scheduler(engine):
    scheduler.add_job(
        _send_daily_whatsapp,
        trigger=CronTrigger(hour=19, minute=0),  # 7 PM every day
        args=[engine],
        id="daily_whatsapp",
        replace_existing=True
    )
    scheduler.start()
    logger.info("Scheduler started — daily WhatsApp at 19:00")


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown()
