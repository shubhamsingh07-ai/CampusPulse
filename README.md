# CampusPulse — PVG College of Science and Commerce

<<<<<<< HEAD
**Developed by Shubham Narendrabahadur Singh**
=======
College Presenty, Timetable & Academic Portal
>>>>>>> origin/main

Unified college attendance (**presenty**), lecture & practical timetable, and academic reports portal for **HOD**, **Class Teachers**, **Subject Teachers**, **Parents**, and **Students** — backed by a **real SQLite database (`data/campuspulse.db`)** using Node.js 24's built-in `node:sqlite` (zero `npm install` needed!).

## Open in VS Code
1. Double-click **`college-presenty.code-workspace`**  
   *(or in VS Code go to **File → Open Folder…** and select `C:\Users\Shubham\.gemini\antigravity\scratch\college-presenty`)*
2. Press **`Ctrl+Shift+B`** (or **Terminal → Run Task → Start CampusPulse Server (SQLite DB)**)  
   *Or run in the VS Code terminal:*
   ```powershell
   node server.js
   ```
3. Open **http://127.0.0.1:4173** in your browser (or press **F5** using the included `.vscode/launch.json`!).

> You can also inspect **`data/campuspulse.db`** directly inside VS Code by installing any SQLite Viewer extension (e.g., *SQLite Viewer*).

## Database Tables (`data/campuspulse.db`)
All information is persisted in relational SQLite tables via the REST API in `server.js`:
- `students` — full student profile, parent/guardian details, DOB, gender, address, fees, student & parent passwords
- `teachers` — employee code, qualification, experience, designation, email, phone, cabin, status, password, `is_class_teacher`
- `hod`, `subjects`, `time_slots`, `timetable_entries`, `timetable_overrides`
- `attendance_sessions`, `attendance_records`, `marks`, `leave_requests`, `notices`, `remarks`
- `pending_students`, `pending_teachers`, `exam_schedule`, `kv_store`

REST endpoints:
- `GET /api/health` — database status & table row counts
- `GET /api/state` / `POST /api/state` — load/save full portal state atomically
- `GET /api/students` — live student table query
- `GET /api/export/db-json` — download full JSON backup of the SQLite database

<<<<<<< HEAD
## Demo Login Credentials (Each Role Locked to Its Own Account)
| Role | ID / Email / Roll No | Password |
|------|---------------------|----------|
| **HOD** (Admin) | `hod.comp@vidyatech.edu` | `hod123` |
| **Class Teacher** | `m.deshmukh@vidyatech.edu` (or `FAC-2014-01`) | `teacher123` |
| **Subject Teacher** | `a.joshi@vidyatech.edu` (or `FAC-2019-04`) | `teacher123` |
| **Subject Teacher** | `k.rao@vidyatech.edu` (or `FAC-2020-07`) | `teacher123` |
| **Student** | `CS-501` (or `CS-502`, `CS-503`, `CS-505`…) | `pass123` |
| **Parent** | `CS-501` (or parent email / phone `9820011001`) | `parent123` |

## Pending Registrations Ready to Verify
- **Class Teacher** (`m.deshmukh@vidyatech.edu`) → *Students & Approvals* → **Tanvi Joshi (`CS-509`)**
- **HOD** (`hod.comp@vidyatech.edu`) → *Faculty & Subjects* → **Prof. Ritu Sharma (`FAC-2026-15`)**

## Key Features
- **Smart Attendance Upload & OCR Verification** (*Teacher Portal → Smart Attendance*):
  - Select Academic Year, Class (`FY`/`SY`/`TY B.Sc. CS`), Division, Subject (assigned subjects only), Lecture Date & Slot.
  - Upload printed or handwritten attendance sheets (**JPG, JPEG, PNG, PDF**, max 10 MB) via drag-and-drop.
  - Python OCR pipeline (`ocr_service/ocr_processor.py`) using **PaddleOCR + OpenCV** (with EasyOCR / Tesseract fallbacks + built-in digital PDF text parser & Pillow/NumPy mark analyzer so PDFs work immediately offline). **No face recognition is used.**
  - Fuzzy matching by Roll No (primary) and student name (handles spelling mistakes & flags duplicates). Unreadable/uncertain rows are **never** automatically marked Absent.
  - Mandatory Teacher Verification before saving to SQLite (`Confirm & Save Attendance`).
  - Automatic summary (`(Present / Total) × 100`) & **Daily Absent Student Report** showing **ONLY absent student names**.
- **HOD Daily Attendance Reports** (*HOD Console → Daily Attendance Reports*):
  - Filter saved database records by Date, Class, Division, Subject, and Teacher.
  - View Daily Absent Reports (ONLY absent names), historical sessions, and the **Attendance Correction Audit Trail**.
  - Export real **PDF** and **Excel (.xlsx)** reports directly from the server (`ocr_service/report_exporter.py`).
- **HOD Multi-Class Teacher Assignment**: Assign or change the **Class Teacher** for **FY B.Sc. CS**, **SY B.Sc. CS**, **TY B.Sc. CS**, or add **any custom class** (e.g., M.Sc. CS, FY BCA, BBA, B.Com) directly from the HOD Dashboard.
=======
## Key Features
>>>>>>> origin/main
- **Strict Login Isolation**: Students, Teachers, and Parents can only access their own account by entering their valid ID/Email & Password (no in-app switching to other teachers' or students' accounts).
- **HOD-Only Timetable & College Hours Editor**: Edit permanent weekly timings, **add/edit/delete lecture, break, and practical slots**, or create **special timing overrides** (for **today only**, **1 week**, **1 month**, or any custom date range — e.g. `12:30 PM – 6:00 PM` with custom breaks and practicals).
- **Verified Registrations**: Real-info validation + mandatory verification checklist for Class Teacher (students) and HOD (teachers).
- **Real SQLite Persistence**: Saves every change automatically to `data/campuspulse.db` with instant fallback to `localStorage` if opened directly via `file://`.
<<<<<<< HEAD

## Optional Full OCR Installation (for handwritten/photo sheets)
```powershell
python -m pip install -r ocr_service/requirements.txt
# Recommended on Python 3.10–3.12 for PaddleOCR + OpenCV:
python -m pip install paddlepaddle paddleocr opencv-python-headless pymupdf
```
Sample test sheets are pre-generated in `data/samples/` (or regenerate with `python ocr_service/generate_sample_sheets.py`).
=======
=======
# 🎓 CampusPulse – College Management System

**A Smart Digital Campus Management Platform for College**

CampusPulse is a web-based college management system designed to simplify and digitize everyday academic and administrative activities. It provides a centralized platform for managing students, teachers, attendance, examinations, timetables, notices and other academic operations.

The platform provides dedicated dashboards for HOD/Admin, Teachers, Students and Parents, making college management more organized, accessible and efficient.

---

## ✨ Key Features

### 1. Role-Based Dashboard
- HOD / Administrator dashboard
- Teacher dashboard
- Student dashboard
- Parent dashboard
- Separate access according to user roles

### 2. Student Management
- Student registration
- Student information management
- Student profile management
- Account approval and management

### 3. Teacher Management
- Teacher registration
- Teacher information management
- Teacher account approval
- Teacher dashboard

### 4. Attendance Management
- Manage student attendance
- View attendance records
- Track attendance information

### 5. Academic Management
- Timetable management
- Examination and marks management
- Academic notices and announcements
- Leave management

### 6. Administrative Management
- User registration and approval
- Manage academic information
- Generate reports
- Data backup and export

### 7. Parent Dashboard
- Parent-specific dashboard
- Access to relevant student information

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Website styling |
| JavaScript | Frontend functionality |
| Node.js | Backend server |
| SQLite | Database management |

The application uses Node.js native HTTP server functionality and SQLite through Node.js's built-in `node:sqlite` module.

---

## 📂 Project Structure

```text
CampusPulse/
│
├── index.html
├── server.js
├── db.js
├── package.json
├── package-lock.json
│
├── css/
│   └── styles.css
│
├── js/
│   ├── app.js
│   ├── data.js
│   ├── store.js
│   ├── charts.js
│   ├── icons.js
│   └── views-*.js
│
├── .gitignore
└── README.md
```

*Note: `views-*.js` represents the individual view files included in the project.*

---

## ⚙️ System Requirements

Before running CampusPulse, install:

- Node.js (version 24 or a compatible version supporting `node:sqlite`)
- npm
- Visual Studio Code (recommended)
- Git
- Modern web browser (Chrome, Edge or Firefox)

---

## 🚀 Installation and Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/shubhamsingh07-ai/CampusPulse.git
```

### Step 2: Open the Project

```bash
cd CampusPulse
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Start the Application

```bash
npm start
```

### Step 5: Open the Website

Open your browser and visit:

```text
http://127.0.0.1:4173
```

CampusPulse should now be running locally.

---

## 🗄️ Database

CampusPulse uses SQLite for storing application data.

- Database management through SQLite.
- Data persistence between application sessions.
- Database initialization handled by the application.
- No separate PostgreSQL or MySQL server is required.

---

## 🔐 User Roles

| Role | Access |
|---|---|
| HOD / Admin | Administrative and academic management |
| Teacher | Teacher dashboard and academic activities |
| Student | Student dashboard and academic information |
| Parent | Parent dashboard and relevant student information |

---

## 🔮 Future Enhancements

The following improvements can be considered for future versions:

- Online fee management
- SMS and email notifications
- Mobile application
- Advanced academic analytics
- Online assignment submission
- Improved reporting system
- Cloud deployment

---

## 👨‍💻 Developer

**Developed by: Shubham Narendrabahadur Singh**

This project has been developed as a digital campus management solution for PVG College of Science and Commerce.

---

## 📜 Copyright

Copyright © 2026 Shubham Narendrabahadur Singh.

All rights reserved.

CampusPulse is an independently developed academic management project. Unauthorized reproduction, redistribution or commercial use of this project's source code without permission from the developer is prohibited.

---

<p align="center">
  **CampusPulse – Making Campus Management Smarter, Simpler and More Efficient.**
</p>
>>>>>>> 71d0a71f77437fb0272acfd287b4a02a9fe049e3
>>>>>>> origin/main
