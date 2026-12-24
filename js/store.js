/* ==========================================================================
   Reactive Client-Side Store with localStorage Persistence
   Updates propagate immediately across Student, Teacher, and Parent portals.
   ========================================================================== */
(function () {
  const STORAGE_KEY = 'campuspulse_state_v1';
  const PREFS_KEY = 'campuspulse_prefs_v1';

  const D = window.CAMPUS_DATA;

  function migrateData(d) {
    if (!Array.isArray(d.teachers) || !d.teachers.length) {
      d.teachers = D.TEACHERS.map((t) => ({ ...t, status: t.status || 'Active' }));
    }
    if (!Array.isArray(d.students) || !d.students.length) {
      d.students = D.STUDENTS.map((s) => ({ ...s }));
    }
    if (!d.subjectAssignments) {
      d.subjectAssignments = {};
      D.SUBJECTS.forEach((s) => { d.subjectAssignments[s.id] = s.teacherId; });
    }
    if (!d.classTeacherId) d.classTeacherId = 'T1';
    if (!d.studentPasswords) {
      d.studentPasswords = {};
      d.students.forEach((st) => { d.studentPasswords[st.id] = 'pass123'; });
    }
    if (!d.teacherPasswords) {
      d.teacherPasswords = {};
      d.teachers.forEach((t) => { d.teacherPasswords[t.id] = 'teacher123'; });
    }
    if (!d.parentPasswords) {
      d.parentPasswords = {};
      d.students.forEach((st) => { d.parentPasswords[st.id] = 'parent123'; });
    }
    if (!Array.isArray(d.pendingStudents)) {
      d.pendingStudents = D.buildSeedState().pendingStudents;
    }
    if (!Array.isArray(d.pendingTeachers)) {
      d.pendingTeachers = D.buildSeedState().pendingTeachers;
    }
    if (!d.hod) d.hod = { ...D.HOD_PROFILE, password: 'hod123' };
    if (!d.hod.password) d.hod.password = 'hod123';
    if (!Array.isArray(d.timeSlots) || !d.timeSlots.length) {
      d.timeSlots = D.TIME_SLOTS.map((sl) => ({ ...sl, breakLabel: sl.isBreak ? 'Lunch Break & Campus Recess' : '' }));
    }
    if (!d.timetable || !Object.keys(d.timetable).length) {
      d.timetable = JSON.parse(JSON.stringify(D.TIMETABLE));
    }
    if (!d.collegeHours) {
      d.collegeHours = { start: '09:00', end: '16:00', label: 'Regular Morning Shift' };
    }
    if (!Array.isArray(d.timetableOverrides)) {
      d.timetableOverrides = [];
    }
    if (!Array.isArray(d.subjects) || !d.subjects.length) {
      d.subjects = D.SUBJECTS.map((s) => ({ ...s }));
    }
<<<<<<< HEAD
    // Always migrate old college name & set developer credit
    if (!d.meta) d.meta = {};
    if (!d.meta.collegeName || /vidyatech/i.test(d.meta.collegeName)) {
      d.meta.collegeName = 'PVG College of Science and Commerce';
    }
    d.meta.developer = 'Shubham Narendrabahadur Singh';
    if (!Array.isArray(d.classes) || !d.classes.length) {
      d.classes = [
        { id: 'FY-BSC-CS', name: 'FY B.Sc. Computer Science', shortName: 'FY B.Sc. CS', program: 'B.Sc. Computer Science', academicYear: '2026-27' },
        { id: 'SY-BSC-CS', name: 'SY B.Sc. Computer Science', shortName: 'SY B.Sc. CS', program: 'B.Sc. Computer Science', academicYear: '2026-27' },
        { id: 'TY-BSC-CS', name: 'TY B.Sc. Computer Science', shortName: 'TY B.Sc. CS', program: 'B.Sc. Computer Science', academicYear: '2026-27' }
      ];
    }
    if (!d.classTeachers || typeof d.classTeachers !== 'object') {
      d.classTeachers = {
        'FY-BSC-CS': 'T2',
        'SY-BSC-CS': d.classTeacherId || 'T1',
        'TY-BSC-CS': 'T3'
      };
    }
=======
>>>>>>> origin/main
    return d;
  }

  // Real SQLite DB sync status (active when served over http:// from server.js)
  const dbStatus = {
    connected: false,
    mode: 'localStorage',
    dbFile: 'data/campuspulse.db',
    syncing: false,
    lastSyncedAt: null,
    counts: null,
    error: null
  };
  let dbSaveTimer = null;
  const canUseApi = () => typeof fetch === 'function' && typeof window.location !== 'undefined' && /^https?:$/.test(window.location.protocol);

  function pushToDb() {
    if (!canUseApi()) return;
    if (dbSaveTimer) clearTimeout(dbSaveTimer);
    dbSaveTimer = setTimeout(async () => {
      try {
        dbStatus.syncing = true;
        const resp = await fetch('/api/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state: data })
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const json = await resp.json();
        dbStatus.connected = true;
        dbStatus.mode = 'SQLite';
        dbStatus.lastSyncedAt = json.updatedAt || new Date().toISOString();
        dbStatus.counts = json.counts || null;
        dbStatus.error = null;
      } catch (err) {
        dbStatus.connected = false;
        dbStatus.mode = 'localStorage (offline)';
        dbStatus.error = err.message;
      } finally {
        dbStatus.syncing = false;
      }
    }, 120);
  }

  async function hydrateFromDb() {
    if (!canUseApi()) return false;
    try {
      const resp = await fetch('/api/state', { cache: 'no-store' });
      if (!resp.ok) return false;
      const json = await resp.json();
      if (json.ok && json.state) {
        data = migrateData(json.state);
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (_) {}
        dbStatus.connected = true;
        dbStatus.mode = 'SQLite';
        dbStatus.counts = json.counts || null;
        dbStatus.lastSyncedAt = new Date().toISOString();
        dbStatus.error = null;
        notify();
        return true;
      }
      // First run: seed the SQLite DB immediately with current state
      const seedResp = await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: data })
      });
      if (seedResp.ok) {
        const sj = await seedResp.json();
        dbStatus.connected = true;
        dbStatus.mode = 'SQLite';
        dbStatus.counts = sj.counts || null;
        dbStatus.lastSyncedAt = sj.updatedAt || new Date().toISOString();
        notify();
        return true;
      }
    } catch (err) {
      dbStatus.connected = false;
      dbStatus.mode = 'localStorage (offline)';
      dbStatus.error = err.message;
    }
    return false;
  }

  function getDbStatus() {
    return { ...dbStatus };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.sessions) && parsed.meta) return migrateData(parsed);
      }
    } catch (_) { /* ignore storage errors */ }
    return migrateData(D.buildSeedState());
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        // Never allow an unauthenticated session for ANY role
        if (p.role === 'student' && !p.studentAuthed) p.role = null;
        if (p.role === 'teacher' && !p.teacherAuthed) p.role = null;
        if (p.role === 'parent' && !p.parentAuthed) p.role = null;
        if (p.role === 'hod' && !p.hodAuthed) p.role = null;
        return p;
      }
    } catch (_) {}
    return {
      theme: 'light',
      role: null,            // 'student' | 'teacher' | 'parent' | 'hod' | null
      studentId: 'ST1',
      studentAuthed: false,
      teacherId: 'T1',
      teacherAuthed: false,
      parentAuthed: false,
      hodAuthed: false
    };
  }

  let data = loadData();
  let prefs = loadPrefs();
  const listeners = new Set();

  function saveData() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (_) {}
    pushToDb();
  }

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function notify() {
    listeners.forEach((fn) => fn());
  }

  function getTeachers() {
    return data.teachers || D.TEACHERS;
  }
  function getSubject(id) {
    const base = D.SUBJECTS.find((s) => s.id === id);
    if (!base) return null;
    const assignedTeacherId = (data.subjectAssignments && data.subjectAssignments[id]) || base.teacherId;
    return { ...base, teacherId: assignedTeacherId };
  }
  function getSubjects() {
    return D.SUBJECTS.map((s) => getSubject(s.id));
  }
<<<<<<< HEAD
  function getClasses() {
    if (!Array.isArray(data.classes) || !data.classes.length) {
      data.classes = [
        { id: 'FY-BSC-CS', name: 'FY B.Sc. Computer Science', shortName: 'FY B.Sc. CS', program: 'B.Sc. Computer Science', academicYear: '2026-27' },
        { id: 'SY-BSC-CS', name: 'SY B.Sc. Computer Science', shortName: 'SY B.Sc. CS', program: 'B.Sc. Computer Science', academicYear: '2026-27' },
        { id: 'TY-BSC-CS', name: 'TY B.Sc. Computer Science', shortName: 'TY B.Sc. CS', program: 'B.Sc. Computer Science', academicYear: '2026-27' }
      ];
    }
    return data.classes;
  }

  function getClassTeachersMap() {
    if (!data.classTeachers || typeof data.classTeachers !== 'object') {
      data.classTeachers = { 'SY-BSC-CS': data.classTeacherId || 'T1' };
    }
    return data.classTeachers;
  }

  function getTeacherAssignedClasses(teacherId) {
    const map = getClassTeachersMap();
    return getClasses().filter((c) => map[c.id] === teacherId);
  }

  function getTeacher(id) {
    const t = getTeachers().find((x) => x.id === id);
    if (!t) return null;
    const assignedClasses = getTeacherAssignedClasses(t.id);
    const isClassTeacher = data.classTeacherId === t.id || assignedClasses.length > 0;
    return {
      ...t,
      isClassTeacher,
      assignedClasses,
=======
  function getTeacher(id) {
    const t = getTeachers().find((x) => x.id === id);
    if (!t) return null;
    const isClassTeacher = data.classTeacherId === t.id;
    return {
      ...t,
      isClassTeacher,
>>>>>>> origin/main
      effectiveDesignation: isClassTeacher ? `${t.designation} & Class Teacher` : t.designation
    };
  }
  function getStudents() {
    return data.students || D.STUDENTS;
  }
<<<<<<< HEAD
  function getClassTeacher(classId = null) {
    if (classId) {
      const tid = getClassTeachersMap()[classId];
      if (tid) return getTeacher(tid);
      return null;
    }
    return getTeacher(getClassTeachersMap()['SY-BSC-CS'] || data.classTeacherId) || getTeacher('T1');
=======
  function getClassTeacher() {
    return getTeacher(data.classTeacherId) || getTeacher('T1');
>>>>>>> origin/main
  }
  function getStudent(id) {
    return getStudents().find((s) => s.id === id);
  }
  function getSlot(id) {
    const regular = (data.timeSlots || D.TIME_SLOTS).find((s) => s.id === id);
    if (regular) return regular;
    for (const ov of (data.timetableOverrides || [])) {
      const found = (ov.slots || []).find((s) => s.id === id);
      if (found) return found;
    }
    return null;
  }

  function format12h(hm) {
    if (!hm || !hm.includes(':')) return hm || '';
    const [hStr, mStr] = hm.split(':');
    let h = Number(hStr);
    const m = mStr.slice(0, 2);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
  }

  function makeSlotLabel(start, end) {
    return `${start} – ${end}`;
  }

  function minutesToHM(totalMin) {
    const h = Math.floor(totalMin / 60) % 24;
    const m = totalMin % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function hmToMinutes(hm) {
    const [h, m] = String(hm || '09:00').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  function getRegularSlots() {
    return (data.timeSlots || D.TIME_SLOTS).slice();
  }

  function getRegularTimetable() {
    return data.timetable || D.TIMETABLE;
  }

  function getOverrideForDate(dateStr) {
    if (!dateStr) return null;
    const list = (data.timetableOverrides || []).filter((o) => dateStr >= o.fromDate && dateStr <= o.toDate);
    if (!list.length) return null;
    // Prefer the most narrowly scoped / newest override
    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
  }

  function getEffectiveSchedule(dateStr, dayName = null) {
    const useDate = dateStr || D.fmtDate(new Date());
    const dObj = new Date(useDate + 'T00:00:00');
    const day = dayName || D.DAY_NAMES[dObj.getDay()];
    const ov = getOverrideForDate(useDate);
    if (ov && Array.isArray(ov.slots) && ov.slots.length) {
      return {
        isOverride: true,
        override: ov,
        label: ov.label,
        collegeStart: ov.collegeStart,
        collegeEnd: ov.collegeEnd,
        slots: ov.slots,
        daySchedule: ov.schedule || {}
      };
    }
    return {
      isOverride: false,
      override: null,
      label: (data.collegeHours && data.collegeHours.label) || 'Regular Shift',
      collegeStart: (data.collegeHours && data.collegeHours.start) || '09:00',
      collegeEnd: (data.collegeHours && data.collegeHours.end) || '16:00',
      slots: getRegularSlots(),
      daySchedule: (getRegularTimetable()[day] || {})
    };
  }

  function setCollegeHours({ start, end, label }) {
    data.collegeHours = {
      start: start || '09:00',
      end: end || '16:00',
      label: (label || 'Regular Shift').trim()
    };
    saveData();
    notify();
  }

  function addTimeSlot({ start, end, isBreak, breakLabel }) {
    const id = `S${Date.now().toString().slice(-4)}`;
    const slot = {
      id,
      start,
      end,
      label: makeSlotLabel(start, end),
      isBreak: !!isBreak,
      breakLabel: isBreak ? (breakLabel || 'Break / Recess').trim() : ''
    };
    data.timeSlots.push(slot);
    data.timeSlots.sort((a, b) => hmToMinutes(a.start) - hmToMinutes(b.start));
    saveData();
    notify();
    return slot;
  }

  function updateTimeSlot(slotId, patch) {
    const sl = data.timeSlots.find((s) => s.id === slotId);
    if (!sl) return false;
    if (patch.start !== undefined) sl.start = patch.start;
    if (patch.end !== undefined) sl.end = patch.end;
    if (patch.isBreak !== undefined) sl.isBreak = !!patch.isBreak;
    if (patch.breakLabel !== undefined) sl.breakLabel = String(patch.breakLabel).trim();
    sl.label = makeSlotLabel(sl.start, sl.end);
    data.timeSlots.sort((a, b) => hmToMinutes(a.start) - hmToMinutes(b.start));
    saveData();
    notify();
    return true;
  }

  function deleteTimeSlot(slotId) {
    data.timeSlots = data.timeSlots.filter((s) => s.id !== slotId);
    D.TEACHING_DAYS.forEach((d) => {
      if (data.timetable[d]) delete data.timetable[d][slotId];
    });
    saveData();
    notify();
  }

  function setTimetableCell(day, slotId, entry) {
    if (!data.timetable[day]) data.timetable[day] = {};
    if (!entry || !entry.subjectId) {
      delete data.timetable[day][slotId];
    } else {
      const sub = getSubject(entry.subjectId);
      data.timetable[day][slotId] = {
        subjectId: entry.subjectId,
        type: entry.type || 'Lecture',
        room: (entry.room || sub?.room || 'A-204').trim()
      };
    }
    saveData();
    notify();
  }

  function buildGeneratedSlots({ start, end, lectureMinutes = 60, breakMinutes = 30, breakLabel = 'Lunch / Tea Break', includePractical = true, practicalMinutes = 90 }) {
    let cur = hmToMinutes(start);
    const endM = hmToMinutes(end);
    const slots = [];
    let lecIdx = 1;
    let breakInserted = false;
    const totalDur = endM - cur;
    const midPoint = cur + Math.floor(totalDur * 0.45);
    const pracReserve = includePractical && totalDur >= practicalMinutes + 90 ? practicalMinutes : 0;

    while (cur + 30 <= endM - pracReserve) {
      if (!breakInserted && breakMinutes > 0 && cur >= midPoint) {
        const bEnd = Math.min(endM - pracReserve, cur + breakMinutes);
        slots.push({
          id: `BRK_${lecIdx}`,
          start: minutesToHM(cur),
          end: minutesToHM(bEnd),
          label: makeSlotLabel(minutesToHM(cur), minutesToHM(bEnd)),
          isBreak: true,
          breakLabel: breakLabel || 'Break / Recess'
        });
        cur = bEnd;
        breakInserted = true;
        continue;
      }
      const nextEnd = Math.min(endM - pracReserve, cur + lectureMinutes);
      if (nextEnd - cur < 25) break;
      slots.push({
        id: `SL_${lecIdx}`,
        start: minutesToHM(cur),
        end: minutesToHM(nextEnd),
        label: makeSlotLabel(minutesToHM(cur), minutesToHM(nextEnd)),
        isBreak: false,
        breakLabel: ''
      });
      cur = nextEnd;
      lecIdx++;
    }

    if (pracReserve > 0 && cur < endM) {
      slots.push({
        id: `PRAC_${lecIdx}`,
        start: minutesToHM(cur),
        end: minutesToHM(endM),
        label: makeSlotLabel(minutesToHM(cur), minutesToHM(endM)),
        isBreak: false,
        breakLabel: 'Practical / Lab'
      });
    }
    return slots;
  }

  function saveTimetableOverride(ov) {
    const rec = {
      id: ov.id || `OV${Date.now()}`,
      label: (ov.label || 'Special College Timing').trim(),
      fromDate: ov.fromDate,
      toDate: ov.toDate || ov.fromDate,
      collegeStart: ov.collegeStart,
      collegeEnd: ov.collegeEnd,
      slots: ov.slots || [],
      schedule: ov.schedule || {},
      createdAt: new Date().toISOString()
    };
    const idx = data.timetableOverrides.findIndex((x) => x.id === rec.id);
    if (idx >= 0) data.timetableOverrides[idx] = rec;
    else data.timetableOverrides.unshift(rec);
    saveData();
    notify();
    return rec;
  }

  function deleteTimetableOverride(id) {
    data.timetableOverrides = data.timetableOverrides.filter((o) => o.id !== id);
    saveData();
    notify();
  }

  // HOD Management Actions
<<<<<<< HEAD
  function assignClassTeacher(teacherId, classId = 'SY-BSC-CS') {
    const t = getTeachers().find((x) => x.id === teacherId);
    if (!t) return false;
    if (!data.classTeachers || typeof data.classTeachers !== 'object') {
      data.classTeachers = {};
    }
    data.classTeachers[classId] = teacherId;
    if (classId === 'SY-BSC-CS' || !data.classTeacherId) {
      data.classTeacherId = teacherId;
    }
=======
  function assignClassTeacher(teacherId) {
    const t = getTeachers().find((x) => x.id === teacherId);
    if (!t) return false;
    data.classTeacherId = teacherId;
>>>>>>> origin/main
    t.status = 'Active';
    saveData();
    notify();
    return true;
  }

<<<<<<< HEAD
  function addClass({ name, shortName, program, academicYear, classTeacherId }) {
    const cleanName = String(name || '').trim();
    if (!cleanName) return { ok: false, error: 'Class name is required.' };
    const id = cleanName.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || `CLS-${Date.now().toString().slice(-4)}`;
    const list = getClasses();
    if (list.some((c) => c.id === id)) {
      return { ok: false, error: 'A class with that name already exists.' };
    }
    const cls = {
      id,
      name: cleanName,
      shortName: (shortName || cleanName).trim(),
      program: (program || 'B.Sc. Computer Science').trim(),
      academicYear: (academicYear || '2026-27').trim()
    };
    list.push(cls);
    if (classTeacherId) {
      getClassTeachersMap()[id] = classTeacherId;
    }
    saveData();
    notify();
    return { ok: true, cls };
  }

  function deleteClass(classId) {
    if (classId === 'SY-BSC-CS') return false; // keep primary active class safe
    data.classes = getClasses().filter((c) => c.id !== classId);
    if (data.classTeachers) delete data.classTeachers[classId];
    saveData();
    notify();
    return true;
  }

=======
>>>>>>> origin/main
  function reassignSubjectTeacher(subjectId, teacherId) {
    if (!data.subjectAssignments) data.subjectAssignments = {};
    data.subjectAssignments[subjectId] = teacherId;
    saveData();
    notify();
  }

  function addTeacher({ name, designation, email, phone, office, qualification, experience, employeeCode, password }) {
    const id = `T${Date.now().toString().slice(-4)}`;
    const cleanName = name.trim().startsWith('Prof.') || name.trim().startsWith('Dr.') ? name.trim() : `Prof. ${name.trim()}`;
    const parts = cleanName.replace(/^(Prof\.|Dr\.)\s*/i, '').trim().split(/\s+/);
    const initials = parts.map((p) => p[0]).join('').toUpperCase().slice(0, 2) || 'FC';
    const palette = ['#0F766E', '#2563EB', '#7C3AED', '#C2410C', '#0284C7', '#BE185D'];
    const teacher = {
      id,
      name: cleanName,
      initials,
      department: 'Computer Engineering',
      designation: designation || 'Assistant Professor',
      email: (email || `${parts[0].toLowerCase()}@vidyatech.edu`).trim(),
      phone: (phone || '+91 98201 44500').trim(),
      office: (office || 'Block A, Cabin 312').trim(),
      qualification: (qualification || 'M.Tech CSE').trim(),
      experience: Number(experience) || 1,
      employeeCode: (employeeCode || `FAC-${new Date().getFullYear()}-${getTeachers().length + 1}`).trim(),
      color: palette[getTeachers().length % palette.length],
      status: 'Active'
    };
    data.teachers.push(teacher);
    if (!data.teacherPasswords) data.teacherPasswords = {};
    data.teacherPasswords[id] = password || 'teacher123';
    saveData();
    notify();
    return teacher;
  }

  function toggleTeacherStatus(teacherId) {
<<<<<<< HEAD
    const assigned = getTeacherAssignedClasses(teacherId);
    if (teacherId === data.classTeacherId || assigned.length > 0) return false; // cannot deactivate any active Class Teacher
=======
    if (teacherId === data.classTeacherId) return false; // cannot deactivate current Class Teacher
>>>>>>> origin/main
    const t = data.teachers.find((x) => x.id === teacherId);
    if (!t) return false;
    t.status = t.status === 'Active' ? 'Inactive' : 'Active';
    saveData();
    notify();
    return true;
  }

  function getTeacherWorkload(teacherId) {
    const assignedSubjects = getSubjects().filter((s) => s.teacherId === teacherId);
    const subjectIds = new Set(assignedSubjects.map((s) => s.id));
    let weeklySlots = 0;
    const tt = getRegularTimetable();
    D.TEACHING_DAYS.forEach((day) => {
      Object.values(tt[day] || {}).forEach((entry) => {
        if (subjectIds.has(entry.subjectId)) weeklySlots++;
      });
    });
    const relSessions = data.sessions.filter((s) => subjectIds.has(s.subjectId));
    let total = 0, attended = 0;
    relSessions.forEach((s) => {
      Object.values(s.records).forEach((r) => { total++; if (isAttended(r)) attended++; });
    });
    const avgPct = total ? Math.round((attended / total) * 1000) / 10 : 0;
    return { assignedSubjects, weeklySlots, sessionsLogged: relSessions.length, avgPct };
  }

  function getClassProgressReport() {
    return getStudents().map((student) => {
      const attendance = computeAttendanceStats(student.id);
      const marks = getStudentMarksSummary(student.id);
      return { student, attendance, marks };
    });
  }

  // Validators for real, accurate registration data
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const NAME_RE = /^[A-Za-z][A-Za-z.\s'-]{2,}$/;
  const MOBILE_DIGITS = (v) => String(v || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');

  function validateStudentRegistration(p) {
    const errors = {};
    const name = (p.name || '').trim();
    const rollNo = (p.rollNo || '').trim().toUpperCase();
    const email = (p.email || '').trim().toLowerCase();
    const phoneD = MOBILE_DIGITS(p.phone);
    const parentName = (p.parentName || '').trim();
    const parentPhoneD = MOBILE_DIGITS(p.parentPhone);
    const parentEmail = (p.parentEmail || '').trim().toLowerCase();
    const address = (p.address || '').trim();
    const dob = (p.dob || '').trim();
    const pwd = String(p.password || '');
    const cpwd = String(p.confirmPassword || '');

    if (!NAME_RE.test(name) || name.split(/\s+/).length < 2) errors.name = 'Enter full legal name (first and last name, letters only).';
    if (!/^CS-\d{3,4}$/i.test(rollNo)) errors.rollNo = 'Use valid Roll No format like CS-510.';
    else {
      const dupActive = getStudents().some((s) => s.rollNo.toUpperCase() === rollNo);
      const dupPending = (data.pendingStudents || []).some((s) => s.status === 'Pending' && s.rollNo.toUpperCase() === rollNo);
      if (dupActive) errors.rollNo = 'This Roll No is already registered.';
      else if (dupPending) errors.rollNo = 'A registration with this Roll No is already pending verification.';
    }
    if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
    else if (getStudents().some((s) => s.email.toLowerCase() === email) || (data.pendingStudents || []).some((s) => s.status === 'Pending' && s.email.toLowerCase() === email)) {
      errors.email = 'This email is already registered or pending approval.';
    }
    if (!/^[6-9]\d{9}$/.test(phoneD)) errors.phone = 'Enter a valid 10-digit mobile number starting with 6–9.';
    if (!dob) errors.dob = 'Date of birth is required.';
    else {
      const age = (Date.now() - new Date(dob + 'T00:00:00').getTime()) / (365.25 * 24 * 3600 * 1000);
      if (isNaN(age) || age < 16 || age > 35) errors.dob = 'Enter a realistic college student DOB (age 16–35).';
    }
    if (!NAME_RE.test(parentName) || parentName.split(/\s+/).length < 2) errors.parentName = 'Enter parent/guardian full name (first & last).';
    if (!/^[6-9]\d{9}$/.test(parentPhoneD)) errors.parentPhone = 'Enter a valid 10-digit parent mobile number.';
    else if (phoneD && parentPhoneD === phoneD) errors.parentPhone = 'Parent mobile number must be different from student mobile number.';
    if (!EMAIL_RE.test(parentEmail)) errors.parentEmail = 'Enter a valid parent email address.';
    if (address.length < 10) errors.address = 'Enter complete residential address (at least 10 characters).';
    if (pwd.length < 6) errors.password = 'Password must be at least 6 characters long.';
    if (pwd !== cpwd) errors.confirmPassword = 'Passwords do not match.';
    if (!p.declaration) errors.declaration = 'You must confirm all submitted details are true and accurate.';

    return { ok: Object.keys(errors).length === 0, errors, normalized: { name, rollNo, email, phone: `+91 ${phoneD.slice(0, 5)} ${phoneD.slice(5)}`, parentName, parentPhone: `+91 ${parentPhoneD.slice(0, 5)} ${parentPhoneD.slice(5)}`, parentEmail, address, dob, gender: p.gender || 'Other', parentRelation: p.parentRelation || 'Father', password: pwd } };
  }

  function registerStudent(payload) {
    const check = validateStudentRegistration(payload);
    if (!check.ok) return check;
    const rec = {
      id: `PST${Date.now()}`,
      ...check.normalized,
      status: 'Pending',
      rejectionReason: '',
      submittedAt: D.fmtDate(new Date())
    };
    data.pendingStudents.unshift(rec);
    saveData();
    notify();
    return { ok: true, record: rec };
  }

  function approveStudentRegistration(pendingId) {
    const req = (data.pendingStudents || []).find((r) => r.id === pendingId);
    if (!req || req.status !== 'Pending') return { ok: false, error: 'Registration not found.' };
    const newId = `ST${Date.now().toString().slice(-5)}`;
    const initials = req.name.split(/\s+/).map((p) => p[0]).join('').toUpperCase().slice(0, 2) || 'ST';
    const palette = ['#3B5BDB', '#0F766E', '#7C3AED', '#0284C7', '#BE185D', '#059669', '#B45309'];
    const student = {
      id: newId,
      rollNo: req.rollNo,
      name: req.name,
      initials,
      color: palette[getStudents().length % palette.length],
      email: req.email,
      phone: req.phone,
      dob: req.dob,
      gender: req.gender,
      address: req.address,
      parentName: req.parentName,
      parentRelation: req.parentRelation,
      parentEmail: req.parentEmail,
      parentPhone: req.parentPhone,
      cgpa: 0,
      attendanceBias: 0.85,
      feeStatus: 'Pending',
      feeTotal: 65000,
      feePaid: 0,
      feeDueDate: '30 Jan 2027'
    };
    data.students.push(student);
    data.studentPasswords[newId] = req.password;
    data.parentPasswords[newId] = 'parent123';
    data.marks[newId] = {};
    D.SUBJECTS.forEach((s) => { data.marks[newId][s.id] = { ut1: 0, ut2: 0, mid: 0, lab: 0 }; });
    req.status = 'Approved';
    req.approvedAt = D.fmtDate(new Date());
    saveData();
    notify();
    return { ok: true, student };
  }

  function rejectStudentRegistration(pendingId, reason) {
    const req = (data.pendingStudents || []).find((r) => r.id === pendingId);
    if (!req) return false;
    req.status = 'Rejected';
    req.rejectionReason = (reason || 'Submitted information could not be verified.').trim();
    saveData();
    notify();
    return true;
  }

  function validateTeacherRegistration(p) {
    const errors = {};
    const name = (p.name || '').trim();
    const employeeCode = (p.employeeCode || '').trim().toUpperCase();
    const email = (p.email || '').trim().toLowerCase();
    const phoneD = MOBILE_DIGITS(p.phone);
    const qualification = (p.qualification || '').trim();
    const experience = p.experience === '' || p.experience === undefined ? NaN : Number(p.experience);
    const office = (p.office || '').trim();
    const pwd = String(p.password || '');
    const cpwd = String(p.confirmPassword || '');

    const cleanNameCheck = name.replace(/^(Prof\.|Dr\.)\s*/i, '').trim();
    if (!NAME_RE.test(cleanNameCheck) || cleanNameCheck.split(/\s+/).length < 2) errors.name = 'Enter full legal name (first and last name).';
    if (employeeCode.length < 4 || !/^[A-Z0-9-]+$/.test(employeeCode)) errors.employeeCode = 'Enter valid Employee Code (e.g. FAC-2026-18).';
    else {
      const dupActive = getTeachers().some((t) => (t.employeeCode || '').toUpperCase() === employeeCode);
      const dupPend = (data.pendingTeachers || []).some((t) => t.status === 'Pending' && t.employeeCode.toUpperCase() === employeeCode);
      if (dupActive) errors.employeeCode = 'Employee code already exists.';
      else if (dupPend) errors.employeeCode = 'Application with this Employee Code is already pending.';
    }
    if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid official college email.';
    else if (getTeachers().some((t) => t.email.toLowerCase() === email) || (data.pendingTeachers || []).some((t) => t.status === 'Pending' && t.email.toLowerCase() === email)) {
      errors.email = 'This email is already registered or pending HOD review.';
    }
    if (!/^[6-9]\d{9}$/.test(phoneD)) errors.phone = 'Enter a valid 10-digit mobile number starting with 6–9.';
    if (qualification.length < 3) errors.qualification = 'Enter highest qualification (e.g. M.Tech CSE, Ph.D.).';
    if (isNaN(experience) || experience < 0 || experience > 45) errors.experience = 'Enter realistic teaching experience (0–45 years).';
    if (pwd.length < 6) errors.password = 'Password must be at least 6 characters long.';
    if (pwd !== cpwd) errors.confirmPassword = 'Passwords do not match.';
    if (!p.declaration) errors.declaration = 'You must confirm all faculty credentials are real and accurate.';

    const fullName = /^(Prof\.|Dr\.)\s/i.test(name) ? name : `Prof. ${name}`;
    return { ok: Object.keys(errors).length === 0, errors, normalized: { name: fullName, employeeCode, department: p.department || 'Computer Engineering', designation: p.designation || 'Assistant Professor', qualification, experience, email, phone: `+91 ${phoneD.slice(0, 5)} ${phoneD.slice(5)}`, office: office || 'Block A, TBD', preferredSubjects: (p.preferredSubjects || '').trim(), password: pwd } };
  }

  function registerTeacher(payload) {
    const check = validateTeacherRegistration(payload);
    if (!check.ok) return check;
    const rec = {
      id: `PTR${Date.now()}`,
      ...check.normalized,
      status: 'Pending',
      rejectionReason: '',
      submittedAt: D.fmtDate(new Date())
    };
    data.pendingTeachers.unshift(rec);
    saveData();
    notify();
    return { ok: true, record: rec };
  }

  function approveTeacherRegistration(pendingId) {
    const req = (data.pendingTeachers || []).find((r) => r.id === pendingId);
    if (!req || req.status !== 'Pending') return { ok: false, error: 'Registration not found.' };
    const teacher = addTeacher({
      name: req.name,
      designation: req.designation,
      email: req.email,
      phone: req.phone,
      office: req.office,
      qualification: req.qualification,
      experience: req.experience,
      employeeCode: req.employeeCode,
      password: req.password
    });
    req.status = 'Approved';
    req.approvedAt = D.fmtDate(new Date());
    saveData();
    notify();
    return { ok: true, teacher };
  }

  function rejectTeacherRegistration(pendingId, reason) {
    const req = (data.pendingTeachers || []).find((r) => r.id === pendingId);
    if (!req) return false;
    req.status = 'Rejected';
    req.rejectionReason = (reason || 'Credentials could not be verified by HOD.').trim();
    saveData();
    notify();
    return true;
  }

  // Strict Authentication for ALL 4 Roles
  function authenticateStudent(identifier, password) {
    const idClean = String(identifier || '').trim().toLowerCase();
    const pwd = String(password || '');
    if (!idClean || !pwd) {
      return { ok: false, error: 'Please enter both Student ID (Roll No) and Password.' };
    }
    const student = getStudents().find((s) =>
      s.rollNo.toLowerCase() === idClean ||
      s.id.toLowerCase() === idClean ||
      s.email.toLowerCase() === idClean
    );
    if (!student) {
      const pend = (data.pendingStudents || []).find((r) =>
        r.rollNo.toLowerCase() === idClean || r.email.toLowerCase() === idClean
      );
      if (pend) {
        if (pend.status === 'Pending') {
          return { ok: false, error: `Your registration (${pend.rollNo}) is pending verification & approval by Class Teacher ${getClassTeacher().name}.` };
        }
        if (pend.status === 'Rejected') {
          return { ok: false, error: `Registration rejected by Class Teacher: ${pend.rejectionReason || 'Invalid details.'}` };
        }
      }
      return { ok: false, error: 'No approved student account found with that Roll No / Email.' };
    }
    const expected = (data.studentPasswords && data.studentPasswords[student.id]) || 'pass123';
    if (pwd !== expected) {
      return { ok: false, error: 'Incorrect password for this Student ID. Please try again.' };
    }
    return { ok: true, student };
  }

  function authenticateTeacher(identifier, password) {
    const idClean = String(identifier || '').trim().toLowerCase();
    const pwd = String(password || '');
    if (!idClean || !pwd) {
      return { ok: false, error: 'Please enter both Faculty Email / ID and Password.' };
    }
    const teacher = getTeachers().find((t) =>
      t.email.toLowerCase() === idClean ||
      t.id.toLowerCase() === idClean ||
      (t.employeeCode || '').toLowerCase() === idClean
    );
    if (!teacher) {
      const pend = (data.pendingTeachers || []).find((r) =>
        r.email.toLowerCase() === idClean || r.employeeCode.toLowerCase() === idClean
      );
      if (pend) {
        if (pend.status === 'Pending') {
          return { ok: false, error: `Your faculty registration (${pend.employeeCode}) is pending verification & approval by the HOD.` };
        }
        if (pend.status === 'Rejected') {
          return { ok: false, error: `Registration rejected by HOD: ${pend.rejectionReason || 'Invalid credentials.'}` };
        }
      }
      return { ok: false, error: 'No approved faculty account found with that Email / Employee ID.' };
    }
    if (teacher.status === 'Inactive') {
      return { ok: false, error: 'This faculty account has been deactivated by the HOD.' };
    }
    const expected = (data.teacherPasswords && data.teacherPasswords[teacher.id]) || 'teacher123';
    if (pwd !== expected) {
      return { ok: false, error: 'Incorrect password for this faculty account.' };
    }
    return { ok: true, teacher };
  }

  function authenticateParent(identifier, password) {
    const idClean = String(identifier || '').trim().toLowerCase();
    const digits = MOBILE_DIGITS(idClean);
    const pwd = String(password || '');
    if (!idClean || !pwd) {
      return { ok: false, error: 'Please enter Ward Roll No / Parent Email / Phone and Password.' };
    }
    const student = getStudents().find((s) =>
      s.rollNo.toLowerCase() === idClean ||
      (s.parentEmail || '').toLowerCase() === idClean ||
      (digits.length === 10 && MOBILE_DIGITS(s.parentPhone) === digits)
    );
    if (!student) {
      return { ok: false, error: 'No registered parent account found for that Ward Roll No, Email, or Phone.' };
    }
    const expected = (data.parentPasswords && data.parentPasswords[student.id]) || 'parent123';
    if (pwd !== expected) {
      return { ok: false, error: 'Incorrect password for this parent account.' };
    }
    return { ok: true, student };
  }

  function authenticateHod(identifier, password) {
    const idClean = String(identifier || '').trim().toLowerCase();
    const pwd = String(password || '');
    const hod = data.hod || D.HOD_PROFILE;
    if (!idClean || !pwd) {
      return { ok: false, error: 'Please enter HOD Email / ID and Password.' };
    }
    if (idClean !== hod.email.toLowerCase() && idClean !== hod.id.toLowerCase()) {
      return { ok: false, error: 'Invalid HOD email or ID.' };
    }
    if (pwd !== (hod.password || 'hod123')) {
      return { ok: false, error: 'Incorrect HOD password.' };
    }
    return { ok: true, hod };
  }

  function changeStudentPassword(studentId, newPassword) {
    if (!data.studentPasswords) data.studentPasswords = {};
    data.studentPasswords[studentId] = String(newPassword).trim();
    saveData();
    notify();
  }

  function getStudentPassword(studentId) {
    return (data.studentPasswords && data.studentPasswords[studentId]) || 'pass123';
  }

  // Is status counted as attended? P, L, E count as present in college presenty policy
  function isAttended(status) {
    return status === 'P' || status === 'L' || status === 'E';
  }

  function computeAttendanceStats(studentId, subjectId = null) {
    let total = 0, present = 0, late = 0, excused = 0, absent = 0;
    data.sessions.forEach((sess) => {
      if (subjectId && sess.subjectId !== subjectId) return;
      const st = sess.records[studentId];
      if (!st) return;
      total++;
      if (st === 'P') present++;
      else if (st === 'L') late++;
      else if (st === 'E') excused++;
      else if (st === 'A') absent++;
    });
    const attended = present + late + excused;
    const pct = total ? Math.round((attended / total) * 1000) / 10 : 0;
    const threshold = data.meta.threshold / 100;

    // Classes needed to reach 75% (or safe bunks remaining)
    let needed = 0;
    let safeBunks = 0;
    if (total > 0) {
      if (attended / total < threshold) {
        needed = Math.ceil((threshold * total - attended) / (1 - threshold));
      } else {
        safeBunks = Math.floor(attended / threshold - total);
      }
    }

    return { total, present, late, excused, absent, attended, pct, needed, safeBunks };
  }

  function getStudentSubjectBreakdown(studentId) {
    return D.SUBJECTS.map((sub) => ({
      subject: sub,
      teacher: getTeacher(sub.teacherId),
      stats: computeAttendanceStats(studentId, sub.id)
    }));
  }

  function getClassOverview() {
    const students = getStudents().map((st) => ({
      student: st,
      stats: computeAttendanceStats(st.id)
    }));
    const avgPct = students.length
      ? Math.round((students.reduce((acc, s) => acc + s.stats.pct, 0) / students.length) * 10) / 10
      : 0;
    const defaulters = students.filter((s) => s.stats.pct < data.meta.threshold)
      .sort((a, b) => a.stats.pct - b.stats.pct);

    const subjectAverages = D.SUBJECTS.map((sub) => {
      let total = 0, attended = 0;
      data.sessions.forEach((sess) => {
        if (sess.subjectId !== sub.id) return;
        Object.values(sess.records).forEach((r) => {
          total++;
          if (isAttended(r)) attended++;
        });
      });
      return {
        subject: sub,
        pct: total ? Math.round((attended / total) * 1000) / 10 : 0,
        sessionsCount: data.sessions.filter((s) => s.subjectId === sub.id).length
      };
    });

    return { students, avgPct, defaulters, subjectAverages };
  }

  function getWeeklyTrend(studentId = null) {
    // Group sessions into last 6 weeks (oldest -> newest)
    const today = new Date();
    const weeks = [];
    for (let w = 5; w >= 0; w--) {
      const end = D.addDays(today, -w * 7);
      const start = D.addDays(end, -6);
      const startStr = D.fmtDate(start);
      const endStr = D.fmtDate(end);
      let total = 0, attended = 0;
      data.sessions.forEach((sess) => {
        if (sess.date < startStr || sess.date > endStr) return;
        if (studentId) {
          const r = sess.records[studentId];
          if (r) { total++; if (isAttended(r)) attended++; }
        } else {
          Object.values(sess.records).forEach((r) => {
            total++; if (isAttended(r)) attended++;
          });
        }
      });
      const label = w === 0 ? 'This wk' : `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
      weeks.push({ label, pct: total ? Math.round((attended / total) * 100) : 0, total, attended });
    }
    return weeks;
  }

  function getStudentMarksSummary(studentId) {
    const stuMarks = data.marks[studentId] || {};
    let totalScore = 0, maxScore = 0, creditsSum = 0, weightedPts = 0;
    const rows = D.SUBJECTS.map((sub) => {
      const m = stuMarks[sub.id] || { ut1: 0, ut2: 0, mid: 0, lab: 0 };
      const total = m.ut1 + m.ut2 + m.mid + m.lab;
      totalScore += total;
      maxScore += 100;
      let grade = 'F', pts = 0;
      if (total >= 88) { grade = 'O'; pts = 10; }
      else if (total >= 78) { grade = 'A+'; pts = 9; }
      else if (total >= 68) { grade = 'A'; pts = 8; }
      else if (total >= 58) { grade = 'B+'; pts = 7; }
      else if (total >= 50) { grade = 'B'; pts = 6; }
      else if (total >= 40) { grade = 'C'; pts = 5; }
      creditsSum += sub.credits;
      weightedPts += pts * sub.credits;
      return { subject: sub, ...m, total, grade, pts };
    });
    const sgpa = creditsSum ? Math.round((weightedPts / creditsSum) * 100) / 100 : 0;
    const pct = maxScore ? Math.round((totalScore / maxScore) * 1000) / 10 : 0;
    return { rows, totalScore, maxScore, pct, sgpa };
  }

  function getRecentAbsences(studentId, days = 10) {
    const cutoff = D.fmtDate(D.addDays(new Date(), -days));
    return data.sessions
      .filter((s) => s.date >= cutoff && (s.records[studentId] === 'A' || s.records[studentId] === 'L'))
      .sort((a, b) => (b.date + b.slotId).localeCompare(a.date + a.slotId));
  }

  function getSession(dateStr, slotId) {
    return data.sessions.find((s) => s.date === dateStr && s.slotId === slotId);
  }

  function saveSession({ date, slotId, subjectId, teacherId, type, room, records, notes }) {
    const d = new Date(date + 'T00:00:00');
    const dayName = D.DAY_NAMES[d.getDay()];
    const id = `${date}_${slotId}`;
    const existingIdx = data.sessions.findIndex((s) => s.id === id);
    const nowTime = new Date().toTimeString().slice(0, 5);
    const sessionObj = {
      id,
      date,
      dayName,
      slotId,
      subjectId,
      teacherId,
      type: type || 'Lecture',
      room: room || getSubject(subjectId)?.room || 'A-204',
      records: { ...records },
      notes: { ...(notes || {}) },
      savedAt: `${date} ${nowTime}`
    };
    if (existingIdx >= 0) {
      data.sessions[existingIdx] = sessionObj;
    } else {
      data.sessions.push(sessionObj);
    }
    saveData();
    notify();
    return sessionObj;
  }

  function submitLeaveRequest({ studentId, fromDate, toDate, reason, submittedBy }) {
    const req = {
      id: `LR${Date.now()}`,
      studentId,
      fromDate,
      toDate,
      reason: reason.trim(),
      submittedBy,
      status: 'Pending',
      teacherNote: '',
      createdAt: D.fmtDate(new Date())
    };
    data.leaveRequests.unshift(req);
    saveData();
    notify();
    return req;
  }

  function reviewLeaveRequest(id, status, teacherNote = '') {
    const req = data.leaveRequests.find((r) => r.id === id);
    if (!req) return;
    req.status = status;
    req.teacherNote = teacherNote;
    saveData();
    notify();
  }

  function addNotice({ title, body, category, author, audience, pinned }) {
    const notice = {
      id: `N${Date.now()}`,
      title: title.trim(),
      body: body.trim(),
      category: category || 'Academic',
      author: author || 'Faculty',
      date: D.fmtDate(new Date()),
      pinned: !!pinned,
      audience: audience || 'All'
    };
    data.notices.unshift(notice);
    saveData();
    notify();
    return notice;
  }

  function addRemark({ studentId, teacherId, type, text }) {
    const remark = {
      id: `R${Date.now()}`,
      studentId,
      teacherId,
      date: D.fmtDate(new Date()),
      type: type || 'Note',
      text: text.trim()
    };
    data.remarks.unshift(remark);
    saveData();
    notify();
    return remark;
  }

  function updateMark(studentId, subjectId, field, value) {
    if (!data.marks[studentId]) data.marks[studentId] = {};
    if (!data.marks[studentId][subjectId]) data.marks[studentId][subjectId] = { ut1: 0, ut2: 0, mid: 0, lab: 0 };
    const maxMap = { ut1: 20, ut2: 20, mid: 30, lab: 30 };
    const num = Math.max(0, Math.min(maxMap[field] || 30, Number(value) || 0));
    data.marks[studentId][subjectId][field] = num;
    saveData();
    notify();
  }

  function resetDemoData() {
    data = migrateData(D.buildSeedState());
    saveData();
    notify();
  }

  function setPrefs(patch) {
    prefs = { ...prefs, ...patch };
    savePrefs();
    notify();
  }

  function getPrefs() {
    return { ...prefs };
  }

  function getState() {
    return data;
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  window.STORE = {
    getState,
    getPrefs,
    setPrefs,
    subscribe,
    hydrateFromDb,
    getDbStatus,
    getTeachers,
    getStudents,
<<<<<<< HEAD
    getClasses,
    getClassTeachersMap,
    getTeacherAssignedClasses,
=======
>>>>>>> origin/main
    getSubjects,
    getSubject,
    getTeacher,
    getClassTeacher,
    getStudent,
    getSlot,
    format12h,
    getRegularSlots,
    getRegularTimetable,
    getOverrideForDate,
    getEffectiveSchedule,
    setCollegeHours,
    addTimeSlot,
    updateTimeSlot,
    deleteTimeSlot,
    setTimetableCell,
    buildGeneratedSlots,
    saveTimetableOverride,
    deleteTimetableOverride,
    assignClassTeacher,
<<<<<<< HEAD
    addClass,
    deleteClass,
=======
>>>>>>> origin/main
    reassignSubjectTeacher,
    addTeacher,
    toggleTeacherStatus,
    getTeacherWorkload,
    getClassProgressReport,
    validateStudentRegistration,
    registerStudent,
    approveStudentRegistration,
    rejectStudentRegistration,
    validateTeacherRegistration,
    registerTeacher,
    approveTeacherRegistration,
    rejectTeacherRegistration,
    authenticateStudent,
    authenticateTeacher,
    authenticateParent,
    authenticateHod,
    changeStudentPassword,
    getStudentPassword,
    isAttended,
    computeAttendanceStats,
    getStudentSubjectBreakdown,
    getClassOverview,
    getWeeklyTrend,
    getStudentMarksSummary,
    getRecentAbsences,
    getSession,
    saveSession,
    submitLeaveRequest,
    reviewLeaveRequest,
    addNotice,
    addRemark,
    updateMark,
    resetDemoData
  };
})();
