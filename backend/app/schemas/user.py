from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime, date


# ── Department ────────────────────────────────────────────────────────────────

class DepartmentCreate(BaseModel):
    name: str
    shift_start: Optional[str] = "09:00"
    shift_end: Optional[str] = "17:00"

class DepartmentResponse(BaseModel):
    id: int
    name: str
    shift_start: Optional[str]
    shift_end: Optional[str]

    class Config:
        from_attributes = True


# ── User ──────────────────────────────────────────────────────────────────────

class UserBase(BaseModel):
    employee_id: str
    full_name: str
    department_id: Optional[int] = None
    mobile_number: Optional[str] = None

class UserCreate(UserBase):
    pass

class UserResponse(UserBase):
    id: int
    created_at: datetime
    department: Optional[DepartmentResponse] = None
    model_config = ConfigDict(from_attributes=True)


# ── Attendance ─────────────────────────────────────────────────────────────────

class AttendanceResponse(BaseModel):
    id: int
    user_id: int
    work_date: date
    check_in_time: Optional[datetime]
    check_out_time: Optional[datetime]
    status: str
    is_late: bool = False
    is_partial: bool = False
    user: UserResponse

    class Config:
        from_attributes = True


class CheckInRequest(BaseModel):
    user_id: int

class CheckOutRequest(BaseModel):
    user_id: int


# ── Face Recognition ───────────────────────────────────────────────────────────

class FaceRecognitionResponse(BaseModel):
    recognized: bool
    confidence: float
    user: Optional[UserResponse] = None
    attendance_status: Optional[str] = None  # current check-in/out status today
