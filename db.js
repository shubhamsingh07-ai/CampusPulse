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
`);

function nowISO() {
  return new Date().toISOString();
}

function getCounts() {
  const tables = [
    'students', 'teachers', 'subjects', 'attendance_sessions', 'attendance_records',
    'marks', 'leave_requests', 'notices', 'remarks', 'pending_students',
    'pending_teachers', 'timetable_overrides'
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
    upsertKv.run('collegeHours', JSON.stringify(state.collegeHours || { start: '09:00', end: '16:00', label: 'Regular Shift' }), ts);
    upsertKv.run('subjectAssignments', JSON.stringify(state.subjectAssignments || {}), ts);
    upsertKv.run('state_initialized', '1', ts);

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
    for (const t of (state.teachers || [])) {
      insTr.run(
        t.id, t.employeeCode || '', t.name, t.initials || '', t.department || 'Computer Engineering',
        t.designation || 'Assistant Professor', t.qualification || '', Number(t.experience) || 0,
        t.email || '', t.phone || '', t.office || '', t.color || '#0F766E', t.status || 'Active',
        (state.teacherPasswords && state.teacherPasswords[t.id]) || 'teacher123',
        t.id === state.classTeacherId ? 1 : 0, ts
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

    // 9. Attendance Sessions & Records
    db.exec('DELETE FROM attendance_records;');
    db.exec('DELETE FROM attendance_sessions;');
    const insSess = db.prepare(`INSERT INTO attendance_sessions
      (id,session_date,day_name,slot_id,subject_id,teacher_id,session_type,room,saved_at)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    const insRec = db.prepare('INSERT INTO attendance_records (session_id,student_id,status,note) VALUES (?,?,?,?)');
    for (const sess of (state.sessions || [])) {
      insSess.run(sess.id, sess.date, sess.dayName, sess.slotId, sess.subjectId, sess.teacherId, sess.type || 'Lecture', sess.room || '', sess.savedAt || '');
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
  const classTeacherId = (db.prepare('SELECT value FROM kv_store WHERE key = ?').get('classTeacherId') || {}).value || 'T1';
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
      room: s.room, records: {}, notes: {}, savedAt: s.saved_at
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
    meta, hod, teachers, students, subjectAssignments, classTeacherId, collegeHours,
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
    parent_name, parent_relation, parent_email, parent_phone, cgpa, fee_status, fee_total, fee_paid, fee_due_date, updated_at
    FROM students ORDER BY roll_no ASC`).all();
}

module.exports = {
  DB_PATH,
  getCounts,
  hasState,
  saveState,
  loadState,
  resetDb,
  getAllStudentsDetailed
};
