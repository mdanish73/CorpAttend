from datetime import datetime, date
from typing import List, Optional
from sqlmodel import Field, Relationship, SQLModel


class Department(SQLModel, table=True):
    """Corporate departments table"""
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(unique=True, index=True)
    shift_start: Optional[str] = Field(default="09:00")
    shift_end: Optional[str] = Field(default="17:00")

    # Relationships
    users: List["User"] = Relationship(back_populates="department")


class User(SQLModel, table=True):
    """Corporate employees only — no role/student fields"""
    id: Optional[int] = Field(default=None, primary_key=True)
    employee_id: str = Field(index=True, unique=True)
    full_name: str
    department_id: Optional[int] = Field(default=None, foreign_key="department.id")
    mobile_number: Optional[str] = Field(default=None)  # For WhatsApp notifications
    created_at: datetime = Field(default_factory=datetime.now)

    # Relationships
    department: Optional["Department"] = Relationship(back_populates="users")
    embeddings: List["FaceEmbedding"] = Relationship(back_populates="user")
    attendance_records: List["Attendance"] = Relationship(back_populates="user")


class FaceEmbedding(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    embedding_json: str  # JSON-serialised vector
    created_at: datetime = Field(default_factory=datetime.now)

    user: "User" = Relationship(back_populates="embeddings")


class Attendance(SQLModel, table=True):
    """
    One record per employee per day.
    check_in_time  — set when employee clicks Check-In
    check_out_time — set when employee clicks Check-Out
    status         — 'Checked In' | 'Checked Out'
    """
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    work_date: date = Field(default_factory=date.today)
    check_in_time: Optional[datetime] = Field(default=None)
    check_out_time: Optional[datetime] = Field(default=None)
    status: str = Field(default="Checked In")  # 'Checked In' | 'Checked Out'
    is_late: bool = Field(default=False)
    is_partial: bool = Field(default=False)

    user: "User" = Relationship(back_populates="attendance_records")
