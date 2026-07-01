from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select
from typing import List, Optional
import json
import io
import cv2
import numpy as np
from datetime import datetime, date, timedelta
from sqlalchemy.orm import selectinload

from app.core.db import get_session
from app.models.database import User, FaceEmbedding, Attendance, Department
from app.schemas.user import (
    UserResponse, AttendanceResponse, FaceRecognitionResponse,
    DepartmentCreate, DepartmentResponse, CheckInRequest, CheckOutRequest
)
from app.services.face_service import FaceService
from app.services.notification_service import (
    build_attendance_csv, send_email_with_csv, ADMIN_EMAIL, send_whatsapp_message
)

router = APIRouter()


# ════════════════════════════════════════════════════════════════════════════
# DEPARTMENT endpoints
# ════════════════════════════════════════════════════════════════════════════

@router.get("/departments/", response_model=List[DepartmentResponse])
async def get_departments(db: AsyncSession = Depends(get_session)):
    result = await db.execute(select(Department))
    return result.scalars().all()


@router.post("/departments/", response_model=DepartmentResponse)
async def create_department(dept: DepartmentCreate, db: AsyncSession = Depends(get_session)):
    existing = await db.execute(select(Department).where(Department.name == dept.name))
    if existing.first():
        raise HTTPException(status_code=400, detail="Department already exists")
    new_dept = Department(
        name=dept.name,
        shift_start=dept.shift_start,
        shift_end=dept.shift_end
    )
    db.add(new_dept)
    await db.commit()
    await db.refresh(new_dept)
    return new_dept


@router.delete("/departments/{dept_id}")
async def delete_department(dept_id: int, db: AsyncSession = Depends(get_session)):
    result = await db.execute(select(Department).where(Department.id == dept_id))
    dept = result.scalar_one_or_none()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    await db.delete(dept)
    await db.commit()
    return {"message": "Department deleted"}


# ════════════════════════════════════════════════════════════════════════════
# USER / REGISTRATION endpoints  (corporate-only, no role field)
# ════════════════════════════════════════════════════════════════════════════

@router.post("/users/", response_model=UserResponse)
async def register_user(
    employee_id: str = Form(...),
    full_name: str = Form(...),
    department_id: Optional[int] = Form(None),
    mobile_number: Optional[str] = Form(None),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_session)
):
    # Duplicate check
    stmt = select(User).where(User.employee_id == employee_id)
    if (await db.execute(stmt)).first():
        raise HTTPException(status_code=400, detail="Employee ID already registered")

    # Validate department
    if department_id:
        dept_result = await db.execute(select(Department).where(Department.id == department_id))
        if not dept_result.first():
            raise HTTPException(status_code=400, detail="Department not found")

    new_user = User(
        employee_id=employee_id,
        full_name=full_name,
        department_id=department_id,
        mobile_number=mobile_number
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    # Face embedding
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    embedding = FaceService.get_embedding_from_frame(img)
    if not embedding:
        await db.delete(new_user)
        await db.commit()
        raise HTTPException(status_code=400, detail="No face detected in the image")

    face_emb = FaceEmbedding(user_id=new_user.id, embedding_json=json.dumps(embedding))
    db.add(face_emb)
    await db.commit()

    # Re-fetch with relationship for response
    stmt = (
        select(User)
        .options(selectinload(User.department))
        .where(User.id == new_user.id)
    )
    result = await db.execute(stmt)
    user_with_dept = result.scalar_one()
    return user_with_dept


@router.get("/users/", response_model=List[UserResponse])
async def get_all_users(db: AsyncSession = Depends(get_session)):
    result = await db.execute(
        select(User).options(selectinload(User.department))
    )
    return result.scalars().all()


@router.patch("/users/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    full_name: Optional[str] = Form(None),
    department_id: Optional[int] = Form(None),
    mobile_number: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_session)
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if full_name is not None:
        user.full_name = full_name
    if department_id is not None:
        user.department_id = department_id
    if mobile_number is not None:
        user.mobile_number = mobile_number

    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


@router.delete("/users/{user_id}")
async def delete_user(user_id: int, db: AsyncSession = Depends(get_session)):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    for emb in (await db.execute(select(FaceEmbedding).where(FaceEmbedding.user_id == user_id))).scalars().all():
        await db.delete(emb)
    for att in (await db.execute(select(Attendance).where(Attendance.user_id == user_id))).scalars().all():
        await db.delete(att)
    await db.delete(user)
    await db.commit()
    return {"message": "User and all associated data deleted"}


# ════════════════════════════════════════════════════════════════════════════
# FACE RECOGNITION  (does NOT auto-mark attendance — user must click Check-In)
# ════════════════════════════════════════════════════════════════════════════

@router.post("/recognize/", response_model=FaceRecognitionResponse)
async def recognize_face(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_session)
):
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    live_embedding = FaceService.get_embedding_from_frame(img)
    if not live_embedding:
        return FaceRecognitionResponse(recognized=False, confidence=0.0)

    all_embeddings = (await db.execute(select(FaceEmbedding))).scalars().all()
    best_user_id, min_dist = None, 1.0

    for emb_record in all_embeddings:
        stored = json.loads(emb_record.embedding_json)
        dist = FaceService.cosine_distance(live_embedding, stored)
        if dist < min_dist and dist < 0.4:
            min_dist = dist
            best_user_id = emb_record.user_id

    if not best_user_id:
        return FaceRecognitionResponse(recognized=False, confidence=0.0)

    user = (
        await db.execute(
            select(User)
            .options(selectinload(User.department))
            .where(User.id == best_user_id)
        )
    ).scalar_one()

    # Current attendance status today
    today = date.today()
    attendance = (await db.execute(
        select(Attendance).where(Attendance.user_id == user.id, Attendance.work_date == today)
    )).scalar_one_or_none()

    attendance_status = attendance.status if attendance else None

    return FaceRecognitionResponse(
        recognized=True,
        user=UserResponse.model_validate(user),
        confidence=round(1.0 - min_dist, 3),
        attendance_status=attendance_status
    )

def _notify_checkin(user, attendance):
    if not user.mobile_number:
        return
    status_str = "Late" if getattr(attendance, 'is_late', False) else "On Time"
    msg = (
        f"*Check-In Recorded*\n"
        f"{user.full_name}\n"
        f"Time: {attendance.check_in_time.strftime('%I:%M %p')}\n"
        f"Date: {attendance.check_in_time.strftime('%d %b %Y')}\n"
        f"Status: {status_str}\n\n"
        f"_Have a productive day!_"
    )
    send_whatsapp_message(user.mobile_number, msg)

# send message to the employees phone number

def _notify_checkout(user, attendance):
    if not user.mobile_number:
        return
    duration = attendance.check_out_time - attendance.check_in_time
    hours, remainder = divmod(int(duration.total_seconds()), 3600)
    minutes = remainder // 60
    status_str = "Early Checkout (Partial Day)" if getattr(attendance, 'is_partial', False) else "Full Day Completed"
    msg = (
        f"*Check-Out Recorded*\n"
        f"{user.full_name}\n"
        f"Check-In:  {attendance.check_in_time.strftime('%I:%M %p')}\n"
        f"Check-Out: {attendance.check_out_time.strftime('%I:%M %p')}\n"
        f"Duration:  {hours}h {minutes}m\n"
        f"Date: {attendance.check_out_time.strftime('%d %b %Y')}\n"
        f"Status: {status_str}\n\n"
        f"_See you tomorrow!_"
    )
    send_whatsapp_message(user.mobile_number, msg)

# ════════════════════════════════════════════════════════════════════════════
# ATTENDANCE — Check-In / Check-Out
# ════════════════════════════════════════════════════════════════════════════

def _is_time_after(current_time: datetime, time_str: str) -> bool:
    if not time_str: return False
    try:
        t = datetime.strptime(time_str, "%H:%M").time()
        return current_time.time() > t
    except ValueError:
        try:
            t = datetime.strptime(time_str, "%H:%M:%S").time()
            return current_time.time() > t
        except ValueError:
            pass
    return False

def _is_time_before(current_time: datetime, time_str: str) -> bool:
    if not time_str: return False
    try:
        t = datetime.strptime(time_str, "%H:%M").time()
        return current_time.time() < t
    except ValueError:
        try:
            t = datetime.strptime(time_str, "%H:%M:%S").time()
            return current_time.time() < t
        except ValueError:
            pass
    return False

@router.post("/attendance/check-in")
async def check_in(req: CheckInRequest, db: AsyncSession = Depends(get_session)):
    user = (await db.execute(select(User).options(selectinload(User.department)).where(User.id == req.user_id))).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    today = date.today()
    existing = (await db.execute(
        select(Attendance).where(Attendance.user_id == req.user_id, Attendance.work_date == today)
    )).scalar_one_or_none()

    now = datetime.now()
    is_late = False
    if user.department and user.department.shift_start:
        is_late = _is_time_after(now, user.department.shift_start)

    if existing:
        if existing.status == "Checked In":
            raise HTTPException(status_code=400, detail="Already checked in. Please check out first.")
        # Allow re-check-in after checkout (e.g. forgot to clock out)
        existing.check_in_time = now
        existing.check_out_time = None
        existing.status = "Checked In"
        existing.is_late = is_late
        db.add(existing)
        await db.commit()
        await db.refresh(existing)
        _notify_checkin(user, existing)
        return {
            "message": f"{user.full_name} checked in successfully.",
            "check_in_time": existing.check_in_time,
            "status": existing.status,
            "is_late": existing.is_late
        }

    attendance = Attendance(
        user_id=req.user_id,
        work_date=today,
        check_in_time=now,
        status="Checked In",
        is_late=is_late
    )
    db.add(attendance)
    await db.commit()
    await db.refresh(attendance)
    _notify_checkin(user, attendance)
    return {
        "message": f"{user.full_name} checked in successfully.",
        "check_in_time": attendance.check_in_time,
        "status": attendance.status,
        "is_late": attendance.is_late
    }

@router.post("/attendance/check-out")
async def check_out(req: CheckOutRequest, db: AsyncSession = Depends(get_session)):
    user = (await db.execute(select(User).options(selectinload(User.department)).where(User.id == req.user_id))).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    today = date.today()
    existing = (await db.execute(
        select(Attendance).where(Attendance.user_id == req.user_id, Attendance.work_date == today)
    )).scalar_one_or_none()

    if not existing:
        raise HTTPException(status_code=400, detail="No check-in found for today. Please check in first.")
    if existing.status == "Checked Out":
        raise HTTPException(status_code=400, detail="Already checked out for today.")
    if not existing.check_in_time:
        raise HTTPException(status_code=400, detail="Cannot check out without a valid check-in.")

    now = datetime.now()
    is_partial = False
    if user.department and user.department.shift_end:
        is_partial = _is_time_before(now, user.department.shift_end)

    existing.check_out_time = now
    existing.status = "Checked Out"
    existing.is_partial = is_partial
    db.add(existing)
    await db.commit()
    await db.refresh(existing)
    # whatsapp message should be sent to the attendee phone number

    _notify_checkout(user, existing)
    return {
        "message": f"{user.full_name} checked out successfully.",
        "check_in_time": existing.check_in_time,
        "check_out_time": existing.check_out_time,
        "status": existing.status,
        "is_partial": existing.is_partial
    }


# ════════════════════════════════════════════════════════════════════════════
# ATTENDANCE LOGS with filters
# ════════════════════════════════════════════════════════════════════════════

def _date_range(filter_type: str):
    """Returns (start_date, end_date) for a given filter."""
    today = date.today()
    if filter_type == "today":
        return today, today
    elif filter_type == "week":
        return today - timedelta(days=today.weekday()), today
    elif filter_type == "month":
        return today.replace(day=1), today
    else:  # all
        return None, None


@router.get("/attendance/", response_model=List[AttendanceResponse])
async def get_attendance_logs(
    filter: Optional[str] = Query(default="all", description="all | today | week | month"),
    search: Optional[str] = Query(default=None),
    exact_date: Optional[str] = Query(default=None, description="YYYY-MM-DD"),
    db: AsyncSession = Depends(get_session)
):
    start, end = _date_range(filter)
    stmt = (
        select(Attendance, User)
        .join(User, Attendance.user_id == User.id)
        .options(selectinload(User.department))
    )

    if exact_date:
        try:
            d = datetime.strptime(exact_date, "%Y-%m-%d").date()
            stmt = stmt.where(Attendance.work_date == d)
        except ValueError:
            pass
    elif start:
        stmt = stmt.where(Attendance.work_date >= start, Attendance.work_date <= end)
        
    if search:
        stmt = stmt.where(
            (User.full_name.ilike(f"%{search}%")) | (User.employee_id.ilike(f"%{search}%"))
        )

    stmt = stmt.order_by(Attendance.work_date.desc(), Attendance.check_in_time.desc())
    rows = (await db.execute(stmt)).all()

    return [
        AttendanceResponse(
            id=att.id,
            user_id=att.user_id,
            work_date=att.work_date,
            check_in_time=att.check_in_time,
            check_out_time=att.check_out_time,
            status=att.status,
            user=UserResponse.model_validate(user)
        )
        for att, user in rows
    ]


@router.delete("/attendance/{attendance_id}")
async def delete_attendance(attendance_id: int, db: AsyncSession = Depends(get_session)):
    att = (await db.execute(
        select(Attendance).where(Attendance.id == attendance_id)
    )).scalar_one_or_none()
    if not att:
        raise HTTPException(status_code=404, detail="Attendance record not found")
    await db.delete(att)
    await db.commit()
    return {"message": "Attendance record deleted"}


# ════════════════════════════════════════════════════════════════════════════
# CSV EXPORT  (returns file download + optionally emails admin)
# ════════════════════════════════════════════════════════════════════════════

async def _fetch_records_for_export(db: AsyncSession, filter_type: str) -> list:
    start, end = _date_range(filter_type)
    
    if filter_type == "today":
        users = (await db.execute(select(User).options(selectinload(User.department)))).scalars().all()
        atts = (await db.execute(select(Attendance).where(Attendance.work_date == date.today()))).scalars().all()
        att_map = {att.user_id: att for att in atts}
        
        results = []
        for user in users:
            att = att_map.get(user.id)
            if att:
                status = att.status
                if getattr(att, 'is_late', False): status += " (Late)"
                if getattr(att, 'is_partial', False): status += " (Partial)"
                results.append({
                    "employee_id": user.employee_id,
                    "full_name": user.full_name,
                    "department": user.department.name if user.department else "N/A",
                    "work_date": date.today(),
                    "check_in_time": att.check_in_time,
                    "check_out_time": att.check_out_time,
                    "status": status
                })
            else:
                results.append({
                    "employee_id": user.employee_id,
                    "full_name": user.full_name,
                    "department": user.department.name if user.department else "N/A",
                    "work_date": date.today(),
                    "check_in_time": None,
                    "check_out_time": None,
                    "status": "Absent"
                })
        return results

    stmt = select(Attendance, User, Department).join(
        User, Attendance.user_id == User.id
    ).outerjoin(Department, User.department_id == Department.id)
    if start:
        stmt = stmt.where(Attendance.work_date >= start, Attendance.work_date <= end)
    stmt = stmt.order_by(Attendance.work_date.desc())
    rows = (await db.execute(stmt)).all()
    
    results = []
    for att, user, dept in rows:
        status = att.status
        if getattr(att, 'is_late', False): status += " (Late)"
        if getattr(att, 'is_partial', False): status += " (Partial)"
        results.append({
            "employee_id":   user.employee_id,
            "full_name":     user.full_name,
            "department":    dept.name if dept else "N/A",
            "work_date":     att.work_date,
            "check_in_time": att.check_in_time,
            "check_out_time":att.check_out_time,
            "status":        status,
        })
    return results


@router.get("/attendance/export/csv")
async def export_attendance_csv(
    range: str = Query(default="today", description="today | week | month | all"),
    email_admin: bool = Query(default=False),
    db: AsyncSession = Depends(get_session)
):
    records = await _fetch_records_for_export(db, range)
    csv_bytes = build_attendance_csv(records)
    filename = f"attendance_{range}_{date.today()}.csv"

    if email_admin:
        sent = send_email_with_csv(
            subject=f"Attendance Report — {range.capitalize()} ({date.today()})",
            body=f"Please find the {range} attendance report attached.\n\nGenerated: {datetime.now().strftime('%Y-%m-%d %H:%M')}",
            csv_bytes=csv_bytes,
            filename=filename
        )
        if not sent:
            raise HTTPException(status_code=500, detail="Email sending failed. Check SMTP configuration in .env")

    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )
