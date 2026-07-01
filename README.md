# CorpAttend — Corporate Face Recognition Attendance System v2.0

A complete AI-powered corporate attendance solution with face recognition, 
department management, check-in/check-out tracking, CSV exports, admin email 
reports, and daily WhatsApp notifications.

---

## What's New in v2.0

| Feature | Status |
|---|---|
| Removed student/role logic — employees only | ✅ |
| Department table + FK on Users | ✅ |
| Mobile number field for WhatsApp | ✅ |
| Check-In / Check-Out buttons on Live Screening | ✅ |
| Duplicate check-in prevention | ✅ |
| Check-out requires prior check-in | ✅ |
| Attendance log filters (Today / Week / Month / All) | ✅ |
| CSV export (per range) | ✅ |
| Email CSV to admin | ✅ |
| Daily 7 PM WhatsApp notifications via Twilio | ✅ |

---

## Project Structure

```
corporate-attendance-system/
├── backend/
│   ├── app/
│   │   ├── api/endpoints.py          # All API routes
│   │   ├── core/db.py                # DB engine & session
│   │   ├── models/database.py        # SQLModel tables
│   │   ├── schemas/user.py           # Pydantic schemas
│   │   ├── services/
│   │   │   ├── face_service.py       # DeepFace wrapper
│   │   │   ├── notification_service.py  # Email + WhatsApp
│   │   │   └── scheduler.py         # APScheduler daily job
│   │   └── main.py
│   ├── .env                          # All configuration
│   └── requirements.txt
└── frontend/
    └── src/
        ├── pages/
        │   ├── Dashboard.jsx
        │   ├── Registration.jsx      # Employee + dept + mobile
        │   ├── Recognition.jsx       # Check-In / Check-Out UI
        │   ├── AttendanceLogs.jsx    # Filters + CSV export
        │   └── UserManagement.jsx
        └── services/api.js
```

---

## Database Schema

### Department
| Column | Type |
|---|---|
| id | INTEGER PK |
| name | TEXT UNIQUE |

### User
| Column | Type |
|---|---|
| id | INTEGER PK |
| employee_id | TEXT UNIQUE |
| full_name | TEXT |
| department_id | INTEGER FK → department.id |
| mobile_number | TEXT (nullable) |
| created_at | DATETIME |

### Attendance
| Column | Type |
|---|---|
| id | INTEGER PK |
| user_id | INTEGER FK → user.id |
| work_date | DATE |
| check_in_time | DATETIME (nullable) |
| check_out_time | DATETIME (nullable) |
| status | TEXT ('Checked In' \| 'Checked Out') |

---

## Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env .env.local  # Edit .env with your actual values

# Run the API server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### .env Configuration

```env
# Admin email — receives CSV reports
ADMIN_EMAIL=admin@yourcompany.com

# Gmail SMTP (use an App Password, not your main password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-gmail@gmail.com
SMTP_PASSWORD=your-16-char-app-password

# Twilio WhatsApp
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
```

> **Gmail tip**: Enable 2FA then create an App Password at  
> https://myaccount.google.com/apppasswords

> **Twilio tip**: Use the sandbox number `+14155238886` for testing.  
> Employees must send "join <sandbox-word>" to it first.  
> For production, register a Twilio WhatsApp Business number.

---

## Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

---

## API Endpoints

### Departments
| Method | Endpoint | Description |
|---|---|---|
| GET | /api/departments/ | List all departments |
| POST | /api/departments/ | Create department |
| DELETE | /api/departments/{id} | Delete department |

### Users
| Method | Endpoint | Description |
|---|---|---|
| POST | /api/users/ | Register employee + face |
| GET | /api/users/ | List all employees |
| PATCH | /api/users/{id} | Update employee |
| DELETE | /api/users/{id} | Delete employee + data |

### Recognition
| Method | Endpoint | Description |
|---|---|---|
| POST | /api/recognize/ | Identify face (no auto attendance) |

### Attendance
| Method | Endpoint | Description |
|---|---|---|
| POST | /api/attendance/check-in | Check in employee |
| POST | /api/attendance/check-out | Check out employee |
| GET | /api/attendance/?filter=today | Get logs with filter |
| GET | /api/attendance/export/csv?range=week&email_admin=true | Export + email |
| DELETE | /api/attendance/{id} | Delete record |

### Filter options
`filter` / `range`: `all` | `today` | `week` | `month`

---

## WhatsApp Notifications

Daily automated messages are sent at **7:00 PM** to every employee 
who has a `mobile_number` in their profile.

Message format:
```
🏢 Corporate Attendance Summary
📅 Date: 07 May 2026
👤 Employee: John Doe
✅ Check-In:  09:02 AM
🚪 Check-Out: 06:00 PM
📊 Status:    Checked Out
```

Employees without attendance show an "Absent / Not Recorded" message.

---

## CSV Export Format

```csv
Employee ID,Full Name,Department,Date,Check-In Time,Check-Out Time,Status
EMP-101,John Doe,Engineering,2026-05-07,09:02:00,18:00:00,Checked Out
EMP-102,Jane Smith,HR,2026-05-07,09:15:00,,Checked In
```
