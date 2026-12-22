# CampusPulse — PVG College of Science and Commerce

College Presenty, Timetable & Academic Portal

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
- **Strict Login Isolation**: Students, Teachers, and Parents can only access their own account by entering their valid ID/Email & Password (no in-app switching to other teachers' or students' accounts).
- **HOD-Only Timetable & College Hours Editor**: Edit permanent weekly timings, **add/edit/delete lecture, break, and practical slots**, or create **special timing overrides** (for **today only**, **1 week**, **1 month**, or any custom date range — e.g. `12:30 PM – 6:00 PM` with custom breaks and practicals).
- **Verified Registrations**: Real-info validation + mandatory verification checklist for Class Teacher (students) and HOD (teachers).
- **Real SQLite Persistence**: Saves every change automatically to `data/campuspulse.db` with instant fallback to `localStorage` if opened directly via `file://`.
