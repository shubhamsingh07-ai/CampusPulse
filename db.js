/* ==========================================================================
   CampusPulse Real SQLite Database Layer (built-in node:sqlite, zero deps)
   Database file: data/campuspulse.db
   Stores all student info, teachers, HOD, timetable, overrides, attendance,
   marks, leaves, notices, remarks, and pending registrations relationally.
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'campuspulse.db');

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = OFF;');

// Initialize relational schema
db.exec(`
  CREATE TABLE IF NOT EXISTS kv_store (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    roll_no TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    initials TEXT,
    color TEXT,
    email TEXT,
    phone TEXT,
    dob TEXT,
    gender TEXT,
    address TEXT,
    parent_name TEXT,
    parent_relation TEXT,
    parent_email TEXT,
    parent_phone TEXT,
    cgpa REAL DEFAULT 0,
    attendance_bias REAL DEFAULT 0.85,
    fee_status TEXT DEFAULT 'Pending',
    fee_total REAL DEFAULT 65000,
    fee_paid REAL DEFAULT 0,
    fee_due_date TEXT,
    student_password TEXT NOT NULL DEFAULT 'pass123',
    parent_password TEXT NOT NULL DEFAULT 'parent123',
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS teachers (
    id TEXT PRIMARY KEY,
    employee_code TEXT,
    name TEXT NOT NULL,
    initials TEXT,
    department TEXT,
    designation TEXT,
    qualification TEXT,
    experience INTEGER DEFAULT 0,
    email TEXT,
    phone TEXT,
    office TEXT,
    color TEXT,
    status TEXT DEFAULT 'Active',
    password TEXT NOT NULL DEFAULT 'teacher123',
    is_class_teacher INTEGER DEFAULT 0,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS hod (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    initials TEXT,
    department TEXT,
    designation TEXT,
    email TEXT,
    phone TEXT,
    office TEXT,
    color TEXT,
    password TEXT NOT NULL DEFAULT 'hod123'
  );

  CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY,
    code TEXT,
    name TEXT,
    short_name TEXT,
    teacher_id TEXT,
    credits INTEGER DEFAULT 3,
    color TEXT,
    room TEXT
  );

  CREATE TABLE IF NOT EXISTS time_slots (
    id TEXT PRIMARY KEY,
    sort_order INTEGER,
    start_time TEXT,
    end_time TEXT,
    label TEXT,
    is_break INTEGER DEFAULT 0,
    break_label TEXT
  );

  CREATE TABLE IF NOT EXISTS timetable_entries (
    day_name TEXT NOT NULL,
    slot_id TEXT NOT NULL,
    subject_id TEXT NOT NULL,
    entry_type TEXT,
    room TEXT,
    PRIMARY KEY (day_name, slot_id)
  );

  CREATE TABLE IF NOT EXISTS timetable_overrides (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    from_date TEXT NOT NULL,
    to_date TEXT NOT NULL,
    college_start TEXT,
    college_end TEXT,
    slots_json TEXT NOT NULL,
    schedule_json TEXT NOT NULL,
    created_at TEXT
  );

  CREATE TABLE IF NOT EXISTS attendance_sessions (
    id TEXT PRIMARY KEY,
    session_date TEXT NOT NULL,
    day_name TEXT,
    slot_id TEXT NOT NULL,
    subject_id TEXT NOT NULL,
    teacher_id TEXT,
    session_type TEXT,
    room TEXT,
    saved_at TEXT
  );

  CREATE TABLE IF NOT EXISTS attendance_records (
    session_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    status TEXT NOT NULL,
    note TEXT,
    PRIMARY KEY (session_id, student_id)
  );

  CREATE TABLE IF NOT EXISTS marks (
    student_id TEXT NOT NULL,
    subject_id TEXT NOT NULL,
    ut1 INTEGER DEFAULT 0,
    ut2 INTEGER DEFAULT 0,
    mid INTEGER DEFAULT 0,
    lab INTEGER DEFAULT 0,
    PRIMARY KEY (student_id, subject_id)
  );

  CREATE TABLE IF NOT EXISTS leave_requests (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    from_date TEXT,
    to_date TEXT,
    reason TEXT,
    submitted_by TEXT,
    status TEXT,
    teacher_note TEXT,
    created_at TEXT
  );

  CREATE TABLE IF NOT EXISTS notices (
    id TEXT PRIMARY KEY,
    title TEXT,
    body TEXT,
    category TEXT,
    author TEXT,
    notice_date TEXT,
    pinned INTEGER DEFAULT 0,
    audience TEXT
  );

  CREATE TABLE IF NOT EXISTS remarks (
    id TEXT PRIMARY KEY,
    student_id TEXT,
    teacher_id TEXT,
    remark_date TEXT,
    remark_type TEXT,
    remark_text TEXT
  );

  CREATE TABLE IF NOT EXISTS pending_students (
    id TEXT PRIMARY KEY,
    roll_no TEXT,
    name TEXT,
    email TEXT,
    phone TEXT,
    dob TEXT,
    gender TEXT,
    parent_name TEXT,
    parent_relation TEXT,
    parent_phone TEXT,
    parent_email TEXT,
    address TEXT,
    password TEXT,
    status TEXT,
    rejection_reason TEXT,
    submitted_at TEXT,
    approved_at TEXT
  );

  CREATE TABLE IF NOT EXISTS pending_teachers (
    id TEXT PRIMARY KEY,
    name TEXT,
    employee_code TEXT,
    department TEXT,
    designation TEXT,
    qualification TEXT,
    experience INTEGER DEFAULT 0,
    email TEXT,
    phone TEXT,
    office TEXT,
    preferred_subjects TEXT,
    password TEXT,
    status TEXT,
    rejection_reason TEXT,
    submitted_at TEXT,
    approved_at TEXT
  );

  CREATE TABLE IF NOT EXISTS exam_schedule (
    sort_order INTEGER PRIMARY KEY,
    subject_id TEXT,
    exam_date TEXT,
    exam_time TEXT,
    hall TEXT,
    exam_type TEXT
  );
<<<<<<< HEAD

  -- Smart Attendance Upload & Daily Absent Report tables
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
`);

// Safe idempotent column additions on existing tables (preserves all live data)
function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

ensureColumn('students', 'class_id', "TEXT DEFAULT 'SY-BSC-CS'");
ensureColumn('students', 'division_id', "TEXT DEFAULT 'DIV-A'");
ensureColumn('students', 'academic_year', "TEXT DEFAULT '2026-27'");

ensureColumn('attendance_sessions', 'class_id', "TEXT DEFAULT 'SY-BSC-CS'");
ensureColumn('attendance_sessions', 'division_id', "TEXT DEFAULT 'DIV-A'");
ensureColumn('attendance_sessions', 'academic_year', "TEXT DEFAULT '2026-27'");
ensureColumn('attendance_sessions', 'upload_id', 'TEXT');
ensureColumn('attendance_sessions', 'source', "TEXT DEFAULT 'manual'");
ensureColumn('attendance_sessions', 'verified_by', 'TEXT');
ensureColumn('attendance_sessions', 'verified_at', 'TEXT');

// Ensure indexes
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_att_sessions_date_sub ON attendance_sessions(session_date, subject_id, class_id, division_id);
  CREATE INDEX IF NOT EXISTS idx_att_uploads_teacher ON attendance_uploads(teacher_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_audit_session ON attendance_audit_log(session_id, created_at);
`);

// Seed PVG College FY / SY / TY B.Sc. CS classes & divisions idempotently
const SEED_CLASSES = [
  ['FY-BSC-CS', 'FY B.Sc. Computer Science', 'FY B.Sc. CS', 'B.Sc. Computer Science', '2026-27'],
  ['SY-BSC-CS', 'SY B.Sc. Computer Science', 'SY B.Sc. CS', 'B.Sc. Computer Science', '2026-27'],
  ['TY-BSC-CS', 'TY B.Sc. Computer Science', 'TY B.Sc. CS', 'B.Sc. Computer Science', '2026-27']
];
const insCls = db.prepare('INSERT OR IGNORE INTO classes (id, name, short_name, program, academic_year) VALUES (?, ?, ?, ?, ?)');
const insDiv = db.prepare('INSERT OR IGNORE INTO divisions (id, class_id, name) VALUES (?, ?, ?)');
for (const c of SEED_CLASSES) {
  insCls.run(c[0], c[1], c[2], c[3], c[4]);
  insDiv.run(`${c[0]}-DIV-A`, c[0], 'A');
  insDiv.run(`${c[0]}-DIV-B`, c[0], 'B');
}
// Keep simple DIV-A / DIV-B ids mapped to existing records cleanly
insDiv.run('DIV-A', 'SY-BSC-CS', 'A');
insDiv.run('DIV-B', 'SY-BSC-CS', 'B');
// Backfill nulls on existing rows
db.exec(`
  UPDATE students SET class_id = 'SY-BSC-CS' WHERE class_id IS NULL OR class_id = '';
  UPDATE students SET division_id = 'DIV-A' WHERE division_id IS NULL OR division_id = '';
  UPDATE students SET academic_year = '2026-27' WHERE academic_year IS NULL OR academic_year = '';
  UPDATE attendance_sessions SET class_id = 'SY-BSC-CS' WHERE class_id IS NULL OR class_id = '';
  UPDATE attendance_sessions SET division_id = 'DIV-A' WHERE division_id IS NULL OR division_id = '';
  UPDATE attendance_sessions SET academic_year = '2026-27' WHERE academic_year IS NULL OR academic_year = '';
  UPDATE attendance_sessions SET source = 'manual' WHERE source IS NULL OR source = '';
=======
>>>>>>> origin/main
`);

function nowISO() {
  return new Date().toISOString();
}

function getCounts() {
  const tables = [
<<<<<<< HEAD
    'students', 'teachers', 'subjects', 'classes', 'divisions',
    'attendance_sessions', 'attendance_records', 'attendance_uploads',
    'attendance_audit_log', 'marks', 'leave_requests', 'notices',
    'remarks', 'pending_students', 'pending_teachers', 'timetable_overrides'
=======
    'students', 'teachers', 'subjects', 'attendance_sessions', 'attendance_records',
    'marks', 'leave_requests', 'notices', 'remarks', 'pending_students',
    'pending_teachers', 'timetable_overrides'
>>>>>>> origin/main
  ];
  const counts = {};
  for (const t of tables) {
    const row = db.prepare(`SELECT COUNT(*) AS cnt FROM ${t}`).get();
    counts[t] = row ? row.cnt : 0;
  }
  return counts;
}

function hasState() {
  const row = db.prepare('SELECT value FROM kv_store WHERE key = ?').get('state_initialized');
  return !!(row && row.value === '1');
}

function saveState(state) {
  const ts = nowISO();
  db.exec('BEGIN TRANSACTION;');
  try {
    // 1. Meta & settings in kv_store
    const upsertKv = db.prepare('INSERT OR REPLACE INTO kv_store (key, value, updated_at) VALUES (?, ?, ?)');
    upsertKv.run('meta', JSON.stringify(state.meta || {}), ts);
    upsertKv.run('classTeacherId', String(state.classTeacherId || 'T1'), ts);
<<<<<<< HEAD
    upsertKv.run('classTeachers', JSON.stringify(state.classTeachers || { 'SY-BSC-CS': state.classTeacherId || 'T1' }), ts);
=======
>>>>>>> origin/main
    upsertKv.run('collegeHours', JSON.stringify(state.collegeHours || { start: '09:00', end: '16:00', label: 'Regular Shift' }), ts);
    upsertKv.run('subjectAssignments', JSON.stringify(state.subjectAssignments || {}), ts);
    upsertKv.run('state_initialized', '1', ts);

<<<<<<< HEAD
    // 1b. Classes (FY / SY / TY / any custom class added by HOD)
    if (Array.isArray(state.classes) && state.classes.length) {
      db.exec('DELETE FROM classes;');
      const insClsSave = db.prepare('INSERT OR REPLACE INTO classes (id, name, short_name, program, academic_year) VALUES (?, ?, ?, ?, ?)');
      const insDivSave = db.prepare('INSERT OR IGNORE INTO divisions (id, class_id, name) VALUES (?, ?, ?)');
      for (const c of state.classes) {
        insClsSave.run(c.id, c.name, c.shortName || c.name, c.program || 'B.Sc. Computer Science', c.academicYear || '2026-27');
        insDivSave.run(`${c.id}-DIV-A`, c.id, 'A');
        insDivSave.run(`${c.id}-DIV-B`, c.id, 'B');
      }
      insDivSave.run('DIV-A', 'SY-BSC-CS', 'A');
      insDivSave.run('DIV-B', 'SY-BSC-CS', 'B');
    }

=======
>>>>>>> origin/main
    // 2. HOD
    db.exec('DELETE FROM hod;');
    if (state.hod) {
      db.prepare(`INSERT INTO hod (id,name,initials,department,designation,email,phone,office,color,password)
        VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
        state.hod.id || 'HOD1', state.hod.name, state.hod.initials, state.hod.department,
        state.hod.designation, state.hod.email, state.hod.phone, state.hod.office,
        state.hod.color, state.hod.password || 'hod123'
      );
    }

    // 3. Students (ALL student details + parent details + passwords)
    db.exec('DELETE FROM students;');
    const insStu = db.prepare(`INSERT INTO students
      (id,roll_no,name,initials,color,email,phone,dob,gender,address,parent_name,parent_relation,parent_email,parent_phone,cgpa,attendance_bias,fee_status,fee_total,fee_paid,fee_due_date,student_password,parent_password,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    for (const s of (state.students || [])) {
      insStu.run(
        s.id, s.rollNo, s.name, s.initials || '', s.color || '#3B5BDB',
        s.email || '', s.phone || '', s.dob || '', s.gender || '', s.address || '',
        s.parentName || '', s.parentRelation || '', s.parentEmail || '', s.parentPhone || '',
        Number(s.cgpa) || 0, Number(s.attendanceBias) || 0.85,
        s.feeStatus || 'Pending', Number(s.feeTotal) || 65000, Number(s.feePaid) || 0,
        s.feeDueDate || '—',
        (state.studentPasswords && state.studentPasswords[s.id]) || 'pass123',
        (state.parentPasswords && state.parentPasswords[s.id]) || 'parent123',
        ts
      );
    }

    // 4. Teachers
    db.exec('DELETE FROM teachers;');
    const insTr = db.prepare(`INSERT INTO teachers
      (id,employee_code,name,initials,department,designation,qualification,experience,email,phone,office,color,status,password,is_class_teacher,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
<<<<<<< HEAD
    const ctMap = state.classTeachers || { 'SY-BSC-CS': state.classTeacherId || 'T1' };
    const assignedTeacherSet = new Set(Object.values(ctMap));
=======
>>>>>>> origin/main
    for (const t of (state.teachers || [])) {
      insTr.run(
        t.id, t.employeeCode || '', t.name, t.initials || '', t.department || 'Computer Engineering',
        t.designation || 'Assistant Professor', t.qualification || '', Number(t.experience) || 0,
        t.email || '', t.phone || '', t.office || '', t.color || '#0F766E', t.status || 'Active',
        (state.teacherPasswords && state.teacherPasswords[t.id]) || 'teacher123',
<<<<<<< HEAD
        (t.id === state.classTeacherId || assignedTeacherSet.has(t.id)) ? 1 : 0, ts
=======
        t.id === state.classTeacherId ? 1 : 0, ts
>>>>>>> origin/main
      );
    }

    // 5. Subjects (optional snapshot)
    if (Array.isArray(state.subjects)) {
      db.exec('DELETE FROM subjects;');
      const insSub = db.prepare('INSERT INTO subjects (id,code,name,short_name,teacher_id,credits,color,room) VALUES (?,?,?,?,?,?,?,?)');
      for (const sub of state.subjects) {
        insSub.run(sub.id, sub.code, sub.name, sub.short, (state.subjectAssignments || {})[sub.id] || sub.teacherId, sub.credits || 3, sub.color, sub.room);
      }
    }

    // 6. Time Slots
    if (Array.isArray(state.timeSlots)) {
      db.exec('DELETE FROM time_slots;');
      const insSl = db.prepare('INSERT INTO time_slots (id,sort_order,start_time,end_time,label,is_break,break_label) VALUES (?,?,?,?,?,?,?)');
      state.timeSlots.forEach((sl, idx) => {
        insSl.run(sl.id, idx, sl.start, sl.end, sl.label, sl.isBreak ? 1 : 0, sl.breakLabel || '');
      });
    }

    // 7. Weekly Timetable Entries
    if (state.timetable) {
      db.exec('DELETE FROM timetable_entries;');
      const insTt = db.prepare('INSERT INTO timetable_entries (day_name,slot_id,subject_id,entry_type,room) VALUES (?,?,?,?,?)');
      for (const [day, slots] of Object.entries(state.timetable)) {
        for (const [slotId, entry] of Object.entries(slots || {})) {
          if (entry && entry.subjectId) {
            insTt.run(day, slotId, entry.subjectId, entry.type || 'Lecture', entry.room || '');
          }
        }
      }
    }

    // 8. Timetable Overrides (Today / 1-month / custom date ranges)
    db.exec('DELETE FROM timetable_overrides;');
    const insOv = db.prepare(`INSERT INTO timetable_overrides
      (id,label,from_date,to_date,college_start,college_end,slots_json,schedule_json,created_at)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    for (const ov of (state.timetableOverrides || [])) {
      insOv.run(
        ov.id, ov.label, ov.fromDate, ov.toDate, ov.collegeStart || '', ov.collegeEnd || '',
        JSON.stringify(ov.slots || []), JSON.stringify(ov.schedule || {}), ov.createdAt || ts
      );
    }

<<<<<<< HEAD
    // 9. Attendance Sessions & Records (preserve Smart OCR metadata on existing sessions!)
    const prevMetaMap = {};
    for (const pm of db.prepare('SELECT id, class_id, division_id, academic_year, upload_id, source, verified_by, verified_at FROM attendance_sessions').all()) {
      prevMetaMap[pm.id] = pm;
    }
    db.exec('DELETE FROM attendance_records;');
    db.exec('DELETE FROM attendance_sessions;');
    const insSess = db.prepare(`INSERT INTO attendance_sessions
      (id,session_date,day_name,slot_id,subject_id,teacher_id,session_type,room,saved_at,class_id,division_id,academic_year,upload_id,source,verified_by,verified_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const insRec = db.prepare('INSERT INTO attendance_records (session_id,student_id,status,note) VALUES (?,?,?,?)');
    for (const sess of (state.sessions || [])) {
      const pm = prevMetaMap[sess.id] || {};
      insSess.run(
        sess.id, sess.date, sess.dayName, sess.slotId, sess.subjectId, sess.teacherId,
        sess.type || 'Lecture', sess.room || '', sess.savedAt || '',
        sess.classId || pm.class_id || 'SY-BSC-CS',
        sess.divisionId || pm.division_id || 'DIV-A',
        sess.academicYear || pm.academic_year || '2026-27',
        sess.uploadId || pm.upload_id || null,
        sess.source || pm.source || 'manual',
        sess.verifiedBy || pm.verified_by || null,
        sess.verifiedAt || pm.verified_at || null
      );
=======
    // 9. Attendance Sessions & Records
    db.exec('DELETE FROM attendance_records;');
    db.exec('DELETE FROM attendance_sessions;');
    const insSess = db.prepare(`INSERT INTO attendance_sessions
      (id,session_date,day_name,slot_id,subject_id,teacher_id,session_type,room,saved_at)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    const insRec = db.prepare('INSERT INTO attendance_records (session_id,student_id,status,note) VALUES (?,?,?,?)');
    for (const sess of (state.sessions || [])) {
      insSess.run(sess.id, sess.date, sess.dayName, sess.slotId, sess.subjectId, sess.teacherId, sess.type || 'Lecture', sess.room || '', sess.savedAt || '');
>>>>>>> origin/main
      for (const [stuId, status] of Object.entries(sess.records || {})) {
        insRec.run(sess.id, stuId, status, (sess.notes && sess.notes[stuId]) || '');
      }
    }

    // 10. Marks
    db.exec('DELETE FROM marks;');
    const insM = db.prepare('INSERT INTO marks (student_id,subject_id,ut1,ut2,mid,lab) VALUES (?,?,?,?,?,?)');
    for (const [stuId, subMap] of Object.entries(state.marks || {})) {
      for (const [subId, m] of Object.entries(subMap || {})) {
        insM.run(stuId, subId, Number(m.ut1) || 0, Number(m.ut2) || 0, Number(m.mid) || 0, Number(m.lab) || 0);
      }
    }

    // 11. Leave Requests
    db.exec('DELETE FROM leave_requests;');
    const insL = db.prepare('INSERT INTO leave_requests (id,student_id,from_date,to_date,reason,submitted_by,status,teacher_note,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
    for (const l of (state.leaveRequests || [])) {
      insL.run(l.id, l.studentId, l.fromDate, l.toDate, l.reason, l.submittedBy, l.status, l.teacherNote || '', l.createdAt || '');
    }

    // 12. Notices
    db.exec('DELETE FROM notices;');
    const insN = db.prepare('INSERT INTO notices (id,title,body,category,author,notice_date,pinned,audience) VALUES (?,?,?,?,?,?,?,?)');
    for (const n of (state.notices || [])) {
      insN.run(n.id, n.title, n.body, n.category, n.author, n.date, n.pinned ? 1 : 0, n.audience || 'All');
    }

    // 13. Remarks
    db.exec('DELETE FROM remarks;');
    const insR = db.prepare('INSERT INTO remarks (id,student_id,teacher_id,remark_date,remark_type,remark_text) VALUES (?,?,?,?,?,?)');
    for (const r of (state.remarks || [])) {
      insR.run(r.id, r.studentId, r.teacherId, r.date, r.type, r.text);
    }

    // 14. Pending Students
    db.exec('DELETE FROM pending_students;');
    const insPS = db.prepare(`INSERT INTO pending_students
      (id,roll_no,name,email,phone,dob,gender,parent_name,parent_relation,parent_phone,parent_email,address,password,status,rejection_reason,submitted_at,approved_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    for (const p of (state.pendingStudents || [])) {
      insPS.run(p.id, p.rollNo, p.name, p.email, p.phone, p.dob, p.gender, p.parentName, p.parentRelation, p.parentPhone, p.parentEmail, p.address, p.password, p.status, p.rejectionReason || '', p.submittedAt || '', p.approvedAt || '');
    }

    // 15. Pending Teachers
    db.exec('DELETE FROM pending_teachers;');
    const insPT = db.prepare(`INSERT INTO pending_teachers
      (id,name,employee_code,department,designation,qualification,experience,email,phone,office,preferred_subjects,password,status,rejection_reason,submitted_at,approved_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    for (const p of (state.pendingTeachers || [])) {
      insPT.run(p.id, p.name, p.employeeCode, p.department, p.designation, p.qualification, Number(p.experience) || 0, p.email, p.phone, p.office || '', p.preferredSubjects || '', p.password, p.status, p.rejectionReason || '', p.submittedAt || '', p.approvedAt || '');
    }

    // 16. Exam Schedule
    db.exec('DELETE FROM exam_schedule;');
    const insEx = db.prepare('INSERT INTO exam_schedule (sort_order,subject_id,exam_date,exam_time,hall,exam_type) VALUES (?,?,?,?,?,?)');
    (state.examSchedule || []).forEach((ex, i) => {
      insEx.run(i, ex.subjectId, ex.date, ex.time, ex.hall, ex.type);
    });

    db.exec('COMMIT;');
    return { ok: true, counts: getCounts(), updatedAt: ts };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function loadState() {
  if (!hasState()) return null;
  const getKv = (k, fallback) => {
    const r = db.prepare('SELECT value FROM kv_store WHERE key = ?').get(k);
    if (!r) return fallback;
    try { return JSON.parse(r.value); } catch (_) { return r.value; }
  };

  const meta = getKv('meta', {});
<<<<<<< HEAD
  if (!meta.collegeName || /vidyatech/i.test(meta.collegeName)) {
    meta.collegeName = 'PVG College of Science and Commerce';
  }
  meta.developer = 'Shubham Narendrabahadur Singh';
  const classTeacherId = (db.prepare('SELECT value FROM kv_store WHERE key = ?').get('classTeacherId') || {}).value || 'T1';
  const classTeachers = getKv('classTeachers', { 'FY-BSC-CS': 'T2', 'SY-BSC-CS': classTeacherId, 'TY-BSC-CS': 'T3' });
  const classes = db.prepare('SELECT * FROM classes ORDER BY id ASC').all().map((c) => ({
    id: c.id, name: c.name, shortName: c.short_name, program: c.program, academicYear: c.academic_year
  }));
=======
  const classTeacherId = (db.prepare('SELECT value FROM kv_store WHERE key = ?').get('classTeacherId') || {}).value || 'T1';
>>>>>>> origin/main
  const collegeHours = getKv('collegeHours', { start: '09:00', end: '16:00', label: 'Regular Shift' });
  const subjectAssignments = getKv('subjectAssignments', {});

  const hodRow = db.prepare('SELECT * FROM hod LIMIT 1').get();
  const hod = hodRow ? {
    id: hodRow.id, name: hodRow.name, initials: hodRow.initials, department: hodRow.department,
    designation: hodRow.designation, email: hodRow.email, phone: hodRow.phone, office: hodRow.office,
    color: hodRow.color, password: hodRow.password
  } : null;

  const studentPasswords = {};
  const parentPasswords = {};
  const students = db.prepare('SELECT * FROM students ORDER BY roll_no ASC').all().map((s) => {
    studentPasswords[s.id] = s.student_password;
    parentPasswords[s.id] = s.parent_password;
    return {
      id: s.id, rollNo: s.roll_no, name: s.name, initials: s.initials, color: s.color,
      email: s.email, phone: s.phone, dob: s.dob, gender: s.gender, address: s.address,
      parentName: s.parent_name, parentRelation: s.parent_relation, parentEmail: s.parent_email,
      parentPhone: s.parent_phone, cgpa: s.cgpa, attendanceBias: s.attendance_bias,
      feeStatus: s.fee_status, feeTotal: s.fee_total, feePaid: s.fee_paid, feeDueDate: s.fee_due_date
    };
  });

  const teacherPasswords = {};
  const teachers = db.prepare('SELECT * FROM teachers ORDER BY id ASC').all().map((t) => {
    teacherPasswords[t.id] = t.password;
    return {
      id: t.id, employeeCode: t.employee_code, name: t.name, initials: t.initials,
      department: t.department, designation: t.designation, qualification: t.qualification,
      experience: t.experience, email: t.email, phone: t.phone, office: t.office,
      color: t.color, status: t.status
    };
  });

  const timeSlotsRows = db.prepare('SELECT * FROM time_slots ORDER BY sort_order ASC').all();
  const timeSlots = timeSlotsRows.length ? timeSlotsRows.map((sl) => ({
    id: sl.id, start: sl.start_time, end: sl.end_time, label: sl.label,
    isBreak: !!sl.is_break, breakLabel: sl.break_label || ''
  })) : null;

  const ttRows = db.prepare('SELECT * FROM timetable_entries').all();
  let timetable = null;
  if (ttRows.length) {
    timetable = {};
    for (const r of ttRows) {
      if (!timetable[r.day_name]) timetable[r.day_name] = {};
      timetable[r.day_name][r.slot_id] = { subjectId: r.subject_id, type: r.entry_type, room: r.room };
    }
  }

  const timetableOverrides = db.prepare('SELECT * FROM timetable_overrides ORDER BY from_date DESC').all().map((o) => ({
    id: o.id, label: o.label, fromDate: o.from_date, toDate: o.to_date,
    collegeStart: o.college_start, collegeEnd: o.college_end,
    slots: JSON.parse(o.slots_json || '[]'),
    schedule: JSON.parse(o.schedule_json || '{}'),
    createdAt: o.created_at
  }));

  const sessMap = {};
  const sessions = db.prepare('SELECT * FROM attendance_sessions ORDER BY session_date ASC, slot_id ASC').all().map((s) => {
    const obj = {
      id: s.id, date: s.session_date, dayName: s.day_name, slotId: s.slot_id,
      subjectId: s.subject_id, teacherId: s.teacher_id, type: s.session_type,
<<<<<<< HEAD
      room: s.room, records: {}, notes: {}, savedAt: s.saved_at,
      classId: s.class_id || 'SY-BSC-CS',
      divisionId: s.division_id || 'DIV-A',
      academicYear: s.academic_year || '2026-27',
      uploadId: s.upload_id || null,
      source: s.source || 'manual',
      verifiedBy: s.verified_by || null,
      verifiedAt: s.verified_at || null
=======
      room: s.room, records: {}, notes: {}, savedAt: s.saved_at
>>>>>>> origin/main
    };
    sessMap[s.id] = obj;
    return obj;
  });
  for (const r of db.prepare('SELECT * FROM attendance_records').all()) {
    const s = sessMap[r.session_id];
    if (s) {
      s.records[r.student_id] = r.status;
      if (r.note) s.notes[r.student_id] = r.note;
    }
  }

  const marks = {};
  for (const m of db.prepare('SELECT * FROM marks').all()) {
    if (!marks[m.student_id]) marks[m.student_id] = {};
    marks[m.student_id][m.subject_id] = { ut1: m.ut1, ut2: m.ut2, mid: m.mid, lab: m.lab };
  }

  const leaveRequests = db.prepare('SELECT * FROM leave_requests ORDER BY created_at DESC').all().map((l) => ({
    id: l.id, studentId: l.student_id, fromDate: l.from_date, toDate: l.to_date,
    reason: l.reason, submittedBy: l.submitted_by, status: l.status,
    teacherNote: l.teacher_note, createdAt: l.created_at
  }));

  const notices = db.prepare('SELECT * FROM notices ORDER BY notice_date DESC').all().map((n) => ({
    id: n.id, title: n.title, body: n.body, category: n.category,
    author: n.author, date: n.notice_date, pinned: !!n.pinned, audience: n.audience
  }));

  const remarks = db.prepare('SELECT * FROM remarks ORDER BY remark_date DESC').all().map((r) => ({
    id: r.id, studentId: r.student_id, teacherId: r.teacher_id,
    date: r.remark_date, type: r.remark_type, text: r.remark_text
  }));

  const pendingStudents = db.prepare('SELECT * FROM pending_students ORDER BY submitted_at DESC').all().map((p) => ({
    id: p.id, rollNo: p.roll_no, name: p.name, email: p.email, phone: p.phone,
    dob: p.dob, gender: p.gender, parentName: p.parent_name, parentRelation: p.parent_relation,
    parentPhone: p.parent_phone, parentEmail: p.parent_email, address: p.address,
    password: p.password, status: p.status, rejectionReason: p.rejection_reason,
    submittedAt: p.submitted_at, approvedAt: p.approved_at
  }));

  const pendingTeachers = db.prepare('SELECT * FROM pending_teachers ORDER BY submitted_at DESC').all().map((p) => ({
    id: p.id, name: p.name, employeeCode: p.employee_code, department: p.department,
    designation: p.designation, qualification: p.qualification, experience: p.experience,
    email: p.email, phone: p.phone, office: p.office, preferredSubjects: p.preferred_subjects,
    password: p.password, status: p.status, rejectionReason: p.rejection_reason,
    submittedAt: p.submitted_at, approvedAt: p.approved_at
  }));

  const examSchedule = db.prepare('SELECT * FROM exam_schedule ORDER BY sort_order ASC').all().map((ex) => ({
    subjectId: ex.subject_id, date: ex.exam_date, time: ex.exam_time, hall: ex.hall, type: ex.exam_type
  }));

  return {
<<<<<<< HEAD
    meta, hod, teachers, students, classes, classTeachers, subjectAssignments, classTeacherId, collegeHours,
=======
    meta, hod, teachers, students, subjectAssignments, classTeacherId, collegeHours,
>>>>>>> origin/main
    studentPasswords, teacherPasswords, parentPasswords,
    pendingStudents, pendingTeachers,
    timeSlots, timetable, timetableOverrides,
    sessions, examSchedule, notices, remarks, leaveRequests, marks
  };
}

function resetDb() {
  db.exec(`
    DELETE FROM kv_store; DELETE FROM students; DELETE FROM teachers; DELETE FROM hod;
    DELETE FROM subjects; DELETE FROM time_slots; DELETE FROM timetable_entries;
    DELETE FROM timetable_overrides; DELETE FROM attendance_records; DELETE FROM attendance_sessions;
    DELETE FROM marks; DELETE FROM leave_requests; DELETE FROM notices; DELETE FROM remarks;
    DELETE FROM pending_students; DELETE FROM pending_teachers; DELETE FROM exam_schedule;
  `);
}

function getAllStudentsDetailed() {
  return db.prepare(`SELECT id, roll_no, name, email, phone, dob, gender, address,
<<<<<<< HEAD
    parent_name, parent_relation, parent_email, parent_phone, cgpa, fee_status, fee_total, fee_paid, fee_due_date,
    class_id, division_id, academic_year, updated_at
    FROM students ORDER BY roll_no ASC`).all();
}

// ==========================================================================
// Smart Attendance Upload, Verification, Daily Absent Report & Audit Helpers
// ==========================================================================

function getSmartMeta() {
  const classes = db.prepare('SELECT * FROM classes ORDER BY id ASC').all();
  const divisions = db.prepare('SELECT * FROM divisions ORDER BY class_id ASC, name ASC').all();
  const subjects = db.prepare('SELECT * FROM subjects ORDER BY code ASC').all();
  const teachers = db.prepare('SELECT id, name, employee_code, email, designation, status, is_class_teacher FROM teachers ORDER BY name ASC').all();
  const assignmentsKv = db.prepare('SELECT value FROM kv_store WHERE key = ?').get('subjectAssignments');
  const assignments = assignmentsKv ? JSON.parse(assignmentsKv.value || '{}') : {};
  return {
    academicYears: ['2026-27', '2025-26', '2024-25'],
    classes: classes.map((c) => ({ id: c.id, name: c.name, shortName: c.short_name, program: c.program, academicYear: c.academic_year })),
    divisions: divisions.map((d) => ({ id: d.id, classId: d.class_id, name: d.name })),
    subjects: subjects.map((s) => ({
      id: s.id, code: s.code, name: s.name, short: s.short_name,
      teacherId: assignments[s.id] || s.teacher_id, credits: s.credits, color: s.color, room: s.room
    })),
    teachers: teachers.map((t) => ({
      id: t.id, name: t.name, employeeCode: t.employee_code, email: t.email,
      designation: t.designation, status: t.status, isClassTeacher: !!t.is_class_teacher
    }))
  };
}

function getStudentsForMatching(classId = null, divisionId = null) {
  let rows = db.prepare('SELECT id, roll_no, name, email, class_id, division_id FROM students ORDER BY roll_no ASC').all();
  // Match within class/division if matching students exist, otherwise return all active students safely
  if (classId && divisionId) {
    const filtered = rows.filter((r) => (r.class_id || 'SY-BSC-CS') === classId && ((r.division_id || 'DIV-A') === divisionId || (divisionId.endsWith('-DIV-A') && (r.division_id || 'DIV-A') === 'DIV-A')));
    if (filtered.length > 0) rows = filtered;
  }
  return rows.map((r) => ({ id: r.id, rollNo: r.roll_no, name: r.name, email: r.email, classId: r.class_id, divisionId: r.division_id }));
}

function verifyUserAuthorized(role, userId) {
  if (!role || !userId) return { ok: false, error: 'Missing authentication identity.' };
  const r = String(role).toLowerCase();
  if (r === 'hod') {
    const h = db.prepare('SELECT * FROM hod WHERE id = ? LIMIT 1').get(userId);
    if (!h) return { ok: false, error: 'HOD account not found.' };
    return { ok: true, role: 'hod', user: h };
  }
  if (r === 'teacher') {
    const t = db.prepare('SELECT * FROM teachers WHERE id = ? LIMIT 1').get(userId);
    if (!t || t.status === 'Inactive') return { ok: false, error: 'Active teacher account required.' };
    return { ok: true, role: 'teacher', user: t, isClassTeacher: !!t.is_class_teacher };
  }
  if (r === 'student') {
    const s = db.prepare('SELECT id, roll_no, name FROM students WHERE id = ? LIMIT 1').get(userId);
    if (!s) return { ok: false, error: 'Student account not found.' };
    return { ok: true, role: 'student', user: s };
  }
  return { ok: false, error: 'Unauthorized role.' };
}

function teacherCanManageSubject(teacherId, subjectId) {
  const t = db.prepare('SELECT id, is_class_teacher, status FROM teachers WHERE id = ?').get(teacherId);
  if (!t || t.status === 'Inactive') return false;
  if (t.is_class_teacher) return true; // Class Teacher can manage all subjects of their class
  const assignmentsKv = db.prepare('SELECT value FROM kv_store WHERE key = ?').get('subjectAssignments');
  const assignments = assignmentsKv ? JSON.parse(assignmentsKv.value || '{}') : {};
  const sub = db.prepare('SELECT teacher_id FROM subjects WHERE id = ?').get(subjectId);
  const assigned = assignments[subjectId] || (sub && sub.teacher_id);
  return assigned === teacherId;
}

function createAttendanceUpload(rec) {
  const ts = nowISO();
  db.prepare(`INSERT INTO attendance_uploads
    (id,teacher_id,subject_id,class_id,division_id,academic_year,attendance_date,slot_id,session_id,original_filename,stored_path,file_type,file_size,ocr_engine,status,extracted_json,warnings_json,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    rec.id, rec.teacherId, rec.subjectId, rec.classId, rec.divisionId,
    rec.academicYear, rec.attendanceDate, rec.slotId, rec.sessionId || null,
    rec.originalFilename, rec.storedPath, rec.fileType, Number(rec.fileSize) || 0,
    rec.ocrEngine || '', rec.status || 'pending_verification',
    JSON.stringify(rec.extracted || {}), JSON.stringify(rec.warnings || []), ts
  );
  return getAttendanceUploadById(rec.id);
}

function getAttendanceUploadById(id) {
  const u = db.prepare('SELECT * FROM attendance_uploads WHERE id = ?').get(id);
  if (!u) return null;
  const teacher = db.prepare('SELECT name FROM teachers WHERE id = ?').get(u.teacher_id);
  const sub = db.prepare('SELECT name, code, short_name FROM subjects WHERE id = ?').get(u.subject_id);
  const cls = db.prepare('SELECT name, short_name FROM classes WHERE id = ?').get(u.class_id);
  return {
    id: u.id, teacherId: u.teacher_id, teacherName: teacher ? teacher.name : u.teacher_id,
    subjectId: u.subject_id, subjectName: sub ? sub.name : u.subject_id, subjectCode: sub ? sub.code : '',
    classId: u.class_id, className: cls ? cls.name : u.class_id,
    divisionId: u.division_id, divisionName: u.division_id.includes('DIV-B') ? 'B' : 'A',
    academicYear: u.academic_year, attendanceDate: u.attendance_date, slotId: u.slot_id,
    sessionId: u.session_id, originalFilename: u.original_filename, fileType: u.file_type,
    fileSize: u.file_size, ocrEngine: u.ocr_engine, status: u.status,
    extracted: JSON.parse(u.extracted_json || '{}'),
    warnings: JSON.parse(u.warnings_json || '[]'),
    totalStudents: u.total_students, presentCount: u.present_count, absentCount: u.absent_count,
    lateCount: u.late_count, excusedCount: u.excused_count, attendancePct: u.attendance_pct,
    createdAt: u.created_at, confirmedAt: u.confirmed_at, verifiedBy: u.verified_by
  };
}

function listAttendanceUploads({ teacherId = null, limit = 50 } = {}) {
  const rows = teacherId
    ? db.prepare('SELECT id FROM attendance_uploads WHERE teacher_id = ? ORDER BY created_at DESC LIMIT ?').all(teacherId, limit)
    : db.prepare('SELECT id FROM attendance_uploads ORDER BY created_at DESC LIMIT ?').all(limit);
  return rows.map((r) => getAttendanceUploadById(r.id)).filter(Boolean);
}

function findDuplicateSession({ attendanceDate, slotId, subjectId, classId, divisionId }) {
  const byId = db.prepare('SELECT * FROM attendance_sessions WHERE id = ?').get(`${attendanceDate}_${slotId}`);
  if (byId) return byId;
  return db.prepare(`SELECT * FROM attendance_sessions
    WHERE session_date = ? AND subject_id = ? AND class_id = ? AND division_id = ? AND slot_id = ? LIMIT 1`).get(
    attendanceDate, subjectId, classId, divisionId, slotId
  );
}

function confirmSmartAttendance({ uploadId, teacherId, verifiedByName, records, notes = {}, extractedMap = {}, overwrite = false, correctionReason = '', classId, divisionId, academicYear, subjectId, attendanceDate, slotId }) {
  const upload = uploadId ? getAttendanceUploadById(uploadId) : null;
  const effClass = classId || (upload && upload.classId) || 'SY-BSC-CS';
  const effDiv = divisionId || (upload && upload.divisionId) || 'DIV-A';
  const effYear = academicYear || (upload && upload.academicYear) || '2026-27';
  const effSub = subjectId || (upload && upload.subjectId) || 'CS501';
  const effDate = attendanceDate || (upload && upload.attendanceDate);
  const effSlot = slotId || (upload && upload.slotId) || 'S1';

  if (!effDate) return { ok: false, status: 400, error: 'Missing attendance date.' };
  const validStatuses = new Set(['P', 'A', 'L', 'E']);
  const recordEntries = Object.entries(records || {});
  if (!recordEntries.length) return { ok: false, status: 400, error: 'No student records provided to save.' };

  // Validate no uncertain / invalid status remains
  for (const [stuId, st] of recordEntries) {
    if (!validStatuses.has(st)) {
      return { ok: false, status: 400, error: `Student ${stuId} has an unverified status (${st}). Please select P, A, L, or E for every student before saving.` };
    }
  }

  // Duplicate session prevention
  const dup = findDuplicateSession({ attendanceDate: effDate, slotId: effSlot, subjectId: effSub, classId: effClass, divisionId: effDiv });
  if (dup && !overwrite) {
    return {
      ok: false,
      status: 409,
      duplicate: true,
      existingSessionId: dup.id,
      error: `Attendance already exists for ${effDate} (${effSlot})! Choose a different slot or confirm an overwrite with a correction reason.`
    };
  }

  const sessionId = dup ? dup.id : `${effDate}_${effSlot}`;
  const dObj = new Date(effDate + 'T00:00:00');
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayName = dayNames[dObj.getDay()] || 'Mon';
  const subRow = db.prepare('SELECT room FROM subjects WHERE id = ?').get(effSub);
  const ts = nowISO();
  const savedAt = `${effDate} ${new Date().toTimeString().slice(0, 5)}`;

  // Load any previous statuses for audit trail comparison
  const oldRecMap = {};
  if (dup) {
    for (const r of db.prepare('SELECT student_id, status FROM attendance_records WHERE session_id = ?').all(dup.id)) {
      oldRecMap[r.student_id] = r.status;
    }
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    if (dup) {
      db.prepare(`UPDATE attendance_sessions
        SET subject_id=?, teacher_id=?, saved_at=?, class_id=?, division_id=?, academic_year=?, upload_id=?, source='smart_ocr', verified_by=?, verified_at=?
        WHERE id=?`).run(effSub, teacherId, savedAt, effClass, effDiv, effYear, uploadId || null, verifiedByName, ts, sessionId);
      db.prepare('DELETE FROM attendance_records WHERE session_id = ?').run(sessionId);
    } else {
      db.prepare(`INSERT INTO attendance_sessions
        (id,session_date,day_name,slot_id,subject_id,teacher_id,session_type,room,saved_at,class_id,division_id,academic_year,upload_id,source,verified_by,verified_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        sessionId, effDate, dayName, effSlot, effSub, teacherId, 'Lecture',
        (subRow && subRow.room) || 'Room A-204', savedAt, effClass, effDiv, effYear,
        uploadId || null, 'smart_ocr', verifiedByName, ts
      );
    }

    const insRec = db.prepare('INSERT INTO attendance_records (session_id, student_id, status, note) VALUES (?, ?, ?, ?)');
    const insAudit = db.prepare(`INSERT INTO attendance_audit_log
      (id,session_id,upload_id,student_id,old_status,new_status,changed_by,changed_by_role,reason,source,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);

    let auditIdx = 0;
    for (const [stuId, finalStatus] of recordEntries) {
      const note = notes[stuId] || '';
      insRec.run(sessionId, stuId, finalStatus, note);

      const prevDbStatus = oldRecMap[stuId] || null;
      const ocrStatus = extractedMap[stuId] || null;
      if (dup && prevDbStatus !== finalStatus) {
        insAudit.run(
          `AUD_${Date.now()}_${auditIdx++}`, sessionId, uploadId || null, stuId,
          prevDbStatus, finalStatus, verifiedByName, 'teacher',
          correctionReason || 'Overwrote existing session via Smart Attendance',
          'manual_verification', ts
        );
      } else if (ocrStatus && ocrStatus !== finalStatus) {
        insAudit.run(
          `AUD_${Date.now()}_${auditIdx++}`, sessionId, uploadId || null, stuId,
          ocrStatus, finalStatus, verifiedByName, 'teacher',
          `Teacher corrected OCR extraction (${ocrStatus} → ${finalStatus})`,
          'smart_ocr', ts
        );
      }
    }

    // Calculate summary strictly from saved DB records!
    const savedRows = db.prepare('SELECT student_id, status FROM attendance_records WHERE session_id = ?').all(sessionId);
    const total = savedRows.length;
    const present = savedRows.filter((r) => r.status === 'P').length;
    const absent = savedRows.filter((r) => r.status === 'A').length;
    const late = savedRows.filter((r) => r.status === 'L').length;
    const excused = savedRows.filter((r) => r.status === 'E').length;
    // Prompt formula: Attendance Percentage = (Present Students / Total Students) × 100
    // Treat P+L+E consistently in overall stats while reporting exact P count
    const attendedPresent = present + late + excused;
    const pct = total ? Math.round((attendedPresent / total) * 10000) / 100 : 0;

    if (uploadId) {
      db.prepare(`UPDATE attendance_uploads
        SET status='confirmed', session_id=?, total_students=?, present_count=?, absent_count=?, late_count=?, excused_count=?, attendance_pct=?, confirmed_at=?, verified_by=?
        WHERE id=?`).run(sessionId, total, attendedPresent, absent, late, excused, pct, ts, verifiedByName, uploadId);
    }

    db.exec('COMMIT;');

    const report = getDailyAbsentReport({ sessionId });
    return { ok: true, sessionId, report, summary: { total, present: attendedPresent, exactPresent: present, absent, late, excused, attendancePct: pct } };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function getDailyAbsentReport({ sessionId = null, date = null, classId = null, divisionId = null, subjectId = null, teacherId = null } = {}) {
  let sessRows = [];
  if (sessionId) {
    const s = db.prepare('SELECT * FROM attendance_sessions WHERE id = ?').get(sessionId);
    if (s) sessRows = [s];
  } else {
    const clauses = [];
    const params = [];
    if (date) { clauses.push('session_date = ?'); params.push(date); }
    if (classId && classId !== 'ALL') { clauses.push('class_id = ?'); params.push(classId); }
    if (divisionId && divisionId !== 'ALL') { clauses.push('division_id = ?'); params.push(divisionId); }
    if (subjectId && subjectId !== 'ALL') { clauses.push('subject_id = ?'); params.push(subjectId); }
    if (teacherId && teacherId !== 'ALL') { clauses.push('teacher_id = ?'); params.push(teacherId); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    sessRows = db.prepare(`SELECT * FROM attendance_sessions ${where} ORDER BY session_date DESC, slot_id DESC`).all(...params);
  }

  if (!sessRows.length) {
    return {
      ok: true,
      found: false,
      date: date || '',
      className: classId && classId !== 'ALL' ? (db.prepare('SELECT name FROM classes WHERE id = ?').get(classId)?.name || classId) : 'All Classes',
      divisionName: divisionId && divisionId !== 'ALL' ? (divisionId.includes('DIV-B') ? 'B' : 'A') : 'All',
      subjectName: subjectId && subjectId !== 'ALL' ? (db.prepare('SELECT name FROM subjects WHERE id = ?').get(subjectId)?.name || subjectId) : 'All Subjects',
      teacherName: teacherId && teacherId !== 'ALL' ? (db.prepare('SELECT name FROM teachers WHERE id = ?').get(teacherId)?.name || teacherId) : 'All Faculty',
      totalStudents: 0, presentCount: 0, absentCount: 0, lateCount: 0, excusedCount: 0, attendancePct: 0,
      absentStudents: [],
      sessions: []
    };
  }

  // Pick single session detail or aggregate matching sessions for that date
  const primary = sessRows[0];
  const subRow = db.prepare('SELECT name, code FROM subjects WHERE id = ?').get(primary.subject_id);
  const trRow = db.prepare('SELECT name FROM teachers WHERE id = ?').get(primary.teacher_id);
  const clsRow = db.prepare('SELECT name FROM classes WHERE id = ?').get(primary.class_id || 'SY-BSC-CS');

  const sessIds = sessRows.map((s) => s.id);
  const placeholders = sessIds.map(() => '?').join(',');
  const recRows = db.prepare(`
    SELECT ar.session_id, ar.student_id, ar.status, ar.note,
           st.name AS student_name, st.roll_no, s.session_date, s.subject_id, s.slot_id,
           sub.name AS subject_name, sub.code AS subject_code
    FROM attendance_records ar
    JOIN attendance_sessions s ON s.id = ar.session_id
    JOIN students st ON st.id = ar.student_id
    LEFT JOIN subjects sub ON sub.id = s.subject_id
    WHERE ar.session_id IN (${placeholders})
    ORDER BY s.session_date DESC, st.roll_no ASC
  `).all(...sessIds);

  const total = recRows.length;
  const exactPresent = recRows.filter((r) => r.status === 'P').length;
  const late = recRows.filter((r) => r.status === 'L').length;
  const excused = recRows.filter((r) => r.status === 'E').length;
  const present = exactPresent + late + excused;
  const absentRows = recRows.filter((r) => r.status === 'A');
  const pct = total ? Math.round((present / total) * 10000) / 100 : 0;

  // CRITICAL: absentStudents contains ONLY students whose status is 'A' (Absent)!
  const absentStudents = absentRows.map((r) => ({
    studentId: r.student_id,
    rollNo: r.roll_no,
    name: r.student_name,
    date: r.session_date,
    subjectId: r.subject_id,
    subjectName: r.subject_name || r.subject_id,
    subjectCode: r.subject_code || '',
    slotId: r.slot_id,
    note: r.note || ''
  }));

  return {
    ok: true,
    found: true,
    sessionId: sessRows.length === 1 ? primary.id : null,
    date: date || primary.session_date,
    academicYear: primary.academic_year || '2026-27',
    classId: primary.class_id || 'SY-BSC-CS',
    className: sessRows.length === 1 || (classId && classId !== 'ALL') ? (clsRow ? clsRow.name : primary.class_id) : 'SY B.Sc. Computer Science',
    divisionId: primary.division_id || 'DIV-A',
    divisionName: (primary.division_id || 'DIV-A').includes('DIV-B') ? 'B' : 'A',
    subjectId: sessRows.length === 1 || (subjectId && subjectId !== 'ALL') ? primary.subject_id : 'ALL',
    subjectName: sessRows.length === 1 || (subjectId && subjectId !== 'ALL') ? (subRow ? `${subRow.name} (${subRow.code})` : primary.subject_id) : `Multiple Subjects (${sessRows.length} sessions)`,
    teacherId: sessRows.length === 1 || (teacherId && teacherId !== 'ALL') ? primary.teacher_id : 'ALL',
    teacherName: sessRows.length === 1 || (teacherId && teacherId !== 'ALL') ? (trRow ? trRow.name : primary.teacher_id) : 'Multiple Faculty',
    source: primary.source || 'manual',
    verifiedBy: primary.verified_by || null,
    generatedAt: new Date().toLocaleString('en-IN'),
    totalStudents: total,
    presentCount: present,
    exactPresentCount: exactPresent,
    absentCount: absentStudents.length,
    lateCount: late,
    excusedCount: excused,
    attendancePct: pct,
    absentStudents,
    sessions: sessRows.map((s) => {
      const sRecs = recRows.filter((r) => r.session_id === s.id);
      const sTot = sRecs.length;
      const sPres = sRecs.filter((r) => r.status !== 'A').length;
      const sAbs = sRecs.filter((r) => r.status === 'A').length;
      const sSub = db.prepare('SELECT name, code FROM subjects WHERE id = ?').get(s.subject_id);
      const sTr = db.prepare('SELECT name FROM teachers WHERE id = ?').get(s.teacher_id);
      return {
        id: s.id, date: s.session_date, slotId: s.slot_id,
        classId: s.class_id || 'SY-BSC-CS', divisionId: s.division_id || 'DIV-A',
        subjectId: s.subject_id, subjectName: sSub ? sSub.name : s.subject_id, subjectCode: sSub ? sSub.code : '',
        teacherId: s.teacher_id, teacherName: sTr ? sTr.name : s.teacher_id,
        source: s.source || 'manual',
        total: sTot, present: sPres, absent: sAbs,
        attendancePct: sTot ? Math.round((sPres / sTot) * 10000) / 100 : 0
      };
    })
  };
}

function getAuditLog({ limit = 60, sessionId = null } = {}) {
  const rows = sessionId
    ? db.prepare(`SELECT a.*, st.name AS student_name, st.roll_no
        FROM attendance_audit_log a LEFT JOIN students st ON st.id = a.student_id
        WHERE a.session_id = ? ORDER BY a.created_at DESC LIMIT ?`).all(sessionId, limit)
    : db.prepare(`SELECT a.*, st.name AS student_name, st.roll_no
        FROM attendance_audit_log a LEFT JOIN students st ON st.id = a.student_id
        ORDER BY a.created_at DESC LIMIT ?`).all(limit);
  return rows.map((r) => ({
    id: r.id, sessionId: r.session_id, uploadId: r.upload_id,
    studentId: r.student_id, studentName: r.student_name || r.student_id, rollNo: r.roll_no || '',
    oldStatus: r.old_status, newStatus: r.new_status,
    changedBy: r.changed_by, changedByRole: r.changed_by_role,
    reason: r.reason, source: r.source, createdAt: r.created_at
  }));
}

function getStudentAbsentDates(studentId) {
  return db.prepare(`
    SELECT s.session_date AS date, s.slot_id AS slotId, s.subject_id AS subjectId,
           sub.name AS subjectName, sub.code AS subjectCode, ar.note, s.source
    FROM attendance_records ar
    JOIN attendance_sessions s ON s.id = ar.session_id
    LEFT JOIN subjects sub ON sub.id = s.subject_id
    WHERE ar.student_id = ? AND ar.status = 'A'
    ORDER BY s.session_date DESC, s.slot_id DESC
  `).all(studentId);
}

=======
    parent_name, parent_relation, parent_email, parent_phone, cgpa, fee_status, fee_total, fee_paid, fee_due_date, updated_at
    FROM students ORDER BY roll_no ASC`).all();
}

>>>>>>> origin/main
module.exports = {
  DB_PATH,
  getCounts,
  hasState,
  saveState,
  loadState,
  resetDb,
<<<<<<< HEAD
  getAllStudentsDetailed,
  getSmartMeta,
  getStudentsForMatching,
  verifyUserAuthorized,
  teacherCanManageSubject,
  createAttendanceUpload,
  getAttendanceUploadById,
  listAttendanceUploads,
  findDuplicateSession,
  confirmSmartAttendance,
  getDailyAbsentReport,
  getAuditLog,
  getStudentAbsentDates
=======
  getAllStudentsDetailed
>>>>>>> origin/main
};
