-- ==========================================================================
-- Migration 001: Smart Attendance Upload, Verification & Daily Absent Reports
-- CampusPulse — PVG College of Science and Commerce
-- Safe & idempotent SQLite migration (preserves all existing records)
-- ==========================================================================

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  program TEXT NOT NULL DEFAULT 'B.Sc. Computer Science',
  academic_year TEXT NOT NULL DEFAULT '2026-27'
);

CREATE TABLE IF NOT EXISTS divisions (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance_uploads (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  division_id TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  attendance_date TEXT NOT NULL,
  slot_id TEXT NOT NULL,
  session_id TEXT,
  original_filename TEXT NOT NULL,
  stored_path TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER DEFAULT 0,
  ocr_engine TEXT,
  status TEXT NOT NULL DEFAULT 'pending_verification',
  extracted_json TEXT,
  total_students INTEGER DEFAULT 0,
  present_count INTEGER DEFAULT 0,
  absent_count INTEGER DEFAULT 0,
  late_count INTEGER DEFAULT 0,
  excused_count INTEGER DEFAULT 0,
  attendance_pct REAL DEFAULT 0,
  warnings_json TEXT,
  created_at TEXT NOT NULL,
  confirmed_at TEXT,
  verified_by TEXT
);

CREATE TABLE IF NOT EXISTS attendance_audit_log (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  upload_id TEXT,
  student_id TEXT NOT NULL,
  old_status TEXT,
  new_status TEXT NOT NULL,
  changed_by TEXT NOT NULL,
  changed_by_role TEXT NOT NULL,
  reason TEXT,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Columns added safely via PRAGMA table_info in db.js:
-- ALTER TABLE students ADD COLUMN class_id TEXT DEFAULT 'SY-BSC-CS';
-- ALTER TABLE students ADD COLUMN division_id TEXT DEFAULT 'DIV-A';
-- ALTER TABLE students ADD COLUMN academic_year TEXT DEFAULT '2026-27';
-- ALTER TABLE attendance_sessions ADD COLUMN class_id TEXT DEFAULT 'SY-BSC-CS';
-- ALTER TABLE attendance_sessions ADD COLUMN division_id TEXT DEFAULT 'DIV-A';
-- ALTER TABLE attendance_sessions ADD COLUMN academic_year TEXT DEFAULT '2026-27';
-- ALTER TABLE attendance_sessions ADD COLUMN upload_id TEXT;
-- ALTER TABLE attendance_sessions ADD COLUMN source TEXT DEFAULT 'manual';
-- ALTER TABLE attendance_sessions ADD COLUMN verified_by TEXT;
-- ALTER TABLE attendance_sessions ADD COLUMN verified_at TEXT;

CREATE INDEX IF NOT EXISTS idx_att_sessions_date_sub
  ON attendance_sessions(session_date, subject_id, class_id, division_id);
CREATE INDEX IF NOT EXISTS idx_att_uploads_teacher
  ON attendance_uploads(teacher_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_session
  ON attendance_audit_log(session_id, created_at);
