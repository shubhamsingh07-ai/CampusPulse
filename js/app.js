/* ==========================================================================
   CampusPulse Main App Controller
   Handles Login, Portal Shell, Routing, Modals, Toasts, and Live Events.
   ========================================================================== */
(function () {
  const D = window.CAMPUS_DATA;
  const S = window.SHARED;
  const appEl = document.getElementById('app');
  const modalRoot = document.getElementById('modal-root');
  const toastRoot = document.getElementById('toast-container');

  const today = new Date();
  const todayStr = D.fmtDate(today);

  function buildDefaultRollcall(dateStr = todayStr, slotId = null) {
    const d = new Date(dateStr + 'T00:00:00');
    const dayName = D.DAY_NAMES[d.getDay()];
    const eff = window.STORE.getEffectiveSchedule(dateStr, dayName);
    const sched = eff.daySchedule || {};
    const validSlots = (eff.slots || []).filter((s) => !s.isBreak).map((s) => s.id);
    const chosenSlot = (slotId && validSlots.includes(slotId)) ? slotId : (Object.keys(sched)[1] || Object.keys(sched)[0] || validSlots[0]);
    const existing = window.STORE.getSession(dateStr, chosenSlot);
    const subjectId = existing ? existing.subjectId : (sched[chosenSlot]?.subjectId || D.SUBJECTS[0].id);

    const records = {};
    const notes = {};
    window.STORE.getStudents().forEach((st) => {
      records[st.id] = existing?.records[st.id] || 'P';
      if (existing?.notes?.[st.id]) notes[st.id] = existing.notes[st.id];
    });

    return {
      date: dateStr,
      slotId: chosenSlot,
      subjectId,
      records,
      notes,
      search: ''
    };
  }

  const ui = {
    authView: 'roles', // 'roles' | 'login-hod' | 'login-teacher' | 'login-parent' | 'login-student' | 'register-student' | 'register-teacher'
    authError: '',
    regErrors: {},
    regValues: {},
    regSuccess: '',
    page: 'dashboard',
    sidebarOpen: false,
    subjectFilter: 'ALL',
    statusFilter: 'ALL',
    calYear: today.getFullYear(),
    calMonth: today.getMonth(),
    selectedCalDate: todayStr,
    calcMiss: 0,
    calcAttend: 0,
    ttMode: 'week',
    ttDay: D.TEACHING_DAYS.includes(S.getTodayDayName()) ? S.getTodayDayName() : 'Mon',
    ttOnlyMine: false,
    reportTab: null,
    marksSubject: D.SUBJECTS[0].id,
    studentSearch: '',
<<<<<<< HEAD
    rollcall: buildDefaultRollcall(),
    smart: {
      tab: 'upload',
      meta: null,
      academicYear: '2026-27',
      classId: 'SY-BSC-CS',
      divisionId: 'DIV-A',
      subjectId: D.SUBJECTS[0].id,
      attendanceDate: todayStr,
      slotId: 'S2',
      selectedFile: null,
      uploading: false,
      progressPct: 0,
      progressText: '',
      uploadId: null,
      uploadedFilename: '',
      ocrEngine: '',
      warnings: [],
      verifyRows: [],
      missingStudents: [],
      duplicateExists: false,
      overwrite: false,
      correctionReason: '',
      lastReport: null,
      uploads: []
    },
    hodReports: {
      date: '',
      classId: 'ALL',
      divisionId: 'ALL',
      subjectId: 'ALL',
      teacherId: 'ALL',
      selectedSessionId: null,
      report: null,
      auditLogs: []
    }
  };

  // Auth headers for Smart Attendance & Report APIs
  function smartAuthHeaders(extra = {}) {
    const prefs = window.STORE.getPrefs();
    const userId = prefs.role === 'hod' ? 'HOD1' : (prefs.role === 'teacher' ? prefs.teacherId : prefs.studentId);
    return {
      'X-CampusPulse-Role': prefs.role || '',
      'X-CampusPulse-User-Id': userId || '',
      ...extra
    };
  }

  async function loadSmartMeta() {
    try {
      const resp = await fetch('/api/smart-attendance/meta', { cache: 'no-store' });
      if (!resp.ok) return;
      const json = await resp.json();
      if (json.ok) {
        ui.smart.meta = json;
        render();
      }
    } catch (_) {}
  }

  async function loadSmartUploads() {
    try {
      const resp = await fetch('/api/smart-attendance/uploads', { headers: smartAuthHeaders(), cache: 'no-store' });
      if (!resp.ok) return;
      const json = await resp.json();
      if (json.ok) {
        ui.smart.uploads = json.uploads || [];
        render();
      }
    } catch (_) {}
  }

  async function loadHodDailyReport(sessionId = null) {
    try {
      ui.hodReports.selectedSessionId = sessionId;
      const hr = ui.hodReports;
      const qs = sessionId
        ? `sessionId=${encodeURIComponent(sessionId)}`
        : `date=${encodeURIComponent(hr.date || '')}&classId=${encodeURIComponent(hr.classId || 'ALL')}&divisionId=${encodeURIComponent(hr.divisionId || 'ALL')}&subjectId=${encodeURIComponent(hr.subjectId || 'ALL')}&teacherId=${encodeURIComponent(hr.teacherId || 'ALL')}`;
      const [repRes, audRes] = await Promise.all([
        fetch(`/api/reports/daily-absent?${qs}`, { headers: smartAuthHeaders(), cache: 'no-store' }),
        fetch(`/api/audit-log${sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''}`, { headers: smartAuthHeaders(), cache: 'no-store' })
      ]);
      if (repRes.ok) hr.report = await repRes.json();
      if (audRes.ok) {
        const aj = await audRes.json();
        hr.auditLogs = aj.logs || [];
      }
      render();
    } catch (err) {
      toast('Could not load report from database: ' + err.message, 'danger');
    }
  }

  function handleSmartFileSelect(file) {
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!['jpg', 'jpeg', 'png', 'pdf'].includes(ext)) {
      toast('Invalid file type! Please select JPG, JPEG, PNG, or PDF.', 'danger');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast('File exceeds 10 MB limit. Please upload a smaller image or PDF.', 'danger');
      return;
    }
    ui.smart.selectedFile = file;
    render();
  }

  async function runSmartUploadAndOCR() {
    const sm = ui.smart;
    if (!sm.selectedFile) return;
    sm.uploading = true;
    sm.progressPct = 20;
    sm.progressText = 'Validating & uploading attendance sheet...';
    render();

    try {
      const b64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(sm.selectedFile);
      });
      sm.progressPct = 55;
      sm.progressText = 'Running Python OCR & fuzzy-matching student records...';
      render();

      const resp = await fetch('/api/smart-attendance/upload', {
        method: 'POST',
        headers: smartAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          academicYear: sm.academicYear,
          classId: sm.classId,
          divisionId: sm.divisionId,
          subjectId: sm.subjectId,
          attendanceDate: sm.attendanceDate,
          slotId: sm.slotId,
          filename: sm.selectedFile.name,
          fileBase64: b64
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        throw new Error(json.error || `Upload failed (HTTP ${resp.status})`);
      }

      sm.progressPct = 100;
      sm.progressText = 'Extraction complete!';
      sm.uploadId = json.upload.id;
      sm.uploadedFilename = json.upload.originalFilename;
      sm.ocrEngine = json.ocr.engine;
      sm.warnings = json.ocr.warnings || [];
      sm.verifyRows = (json.ocr.rows || []).map((r) => ({ ...r }));
      sm.missingStudents = json.ocr.missingStudents || [];
      sm.duplicateExists = !!json.duplicateExists;
      sm.overwrite = false;
      sm.correctionReason = '';
      sm.uploading = false;
      sm.tab = 'verify';
      render();
      toast(`Extracted ${sm.verifyRows.length} row(s) via ${sm.ocrEngine}. Please verify before saving.`, 'success');
    } catch (err) {
      sm.uploading = false;
      sm.progressPct = 0;
      render();
      toast(err.message, 'danger');
    }
  }

  async function confirmSmartAttendanceSave() {
    const sm = ui.smart;
    const rows = sm.verifyRows || [];
    const unresolved = rows.filter((r) => !r.studentId || !['P', 'A', 'L', 'E'].includes(r.status));
    if (unresolved.length) {
      toast(`Please resolve ${unresolved.length} unverified/unmatched row(s) first.`, 'warning');
      return;
    }
    if (sm.duplicateExists && !sm.overwrite) {
      toast('Attendance already exists for this date & slot. Confirm overwrite or pick another slot.', 'warning');
      return;
    }
    if (sm.duplicateExists && sm.overwrite && (sm.correctionReason || '').trim().length < 3) {
      toast('Please enter a brief correction reason for overwriting existing attendance.', 'warning');
      return;
    }

    const records = {};
    const notes = {};
    const extractedMap = {};
    for (const r of rows) {
      records[r.studentId] = r.status;
      if (r.note) notes[r.studentId] = r.note;
      if (r.extractedStatus) extractedMap[r.studentId] = r.extractedStatus;
    }

    try {
      const resp = await fetch('/api/smart-attendance/confirm', {
        method: 'POST',
        headers: smartAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          uploadId: sm.uploadId,
          academicYear: sm.academicYear,
          classId: sm.classId,
          divisionId: sm.divisionId,
          subjectId: sm.subjectId,
          attendanceDate: sm.attendanceDate,
          slotId: sm.slotId,
          records,
          notes,
          extractedMap,
          overwrite: sm.overwrite,
          correctionReason: sm.correctionReason
        })
      });
      const json = await resp.json();
      if (!resp.ok || !json.ok) {
        if (json.duplicate) {
          sm.duplicateExists = true;
          render();
        }
        throw new Error(json.error || `Save failed (HTTP ${resp.status})`);
      }

      sm.lastReport = json.report;
      sm.tab = 'report';
      sm.selectedFile = null;
      await window.STORE.hydrateFromDb();
      loadSmartUploads();
      toast(`Saved! ${json.summary.present}/${json.summary.total} present (${json.summary.attendancePct}%) · ${json.summary.absent} absent.`, 'success');
      render();
    } catch (err) {
      toast(err.message, 'danger');
    }
  }

=======
    rollcall: buildDefaultRollcall()
  };

>>>>>>> origin/main
  function toast(msg, type = 'success') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `${icon(type === 'danger' ? 'alert-triangle' : (type === 'warning' ? 'info' : 'check-circle'), 'icon-sm')}<span>${S.esc(msg)}</span>`;
    toastRoot.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(12px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  function openModal(title, bodyHtml, { wide = false } = {}) {
    modalRoot.innerHTML = `
      <div class="modal-dialog ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${S.esc(title)}">
        <div class="modal-header">
          <div>
            <h3>${S.esc(title)}</h3>
          </div>
          <button type="button" class="btn btn-icon btn-sm" data-action="close-modal" aria-label="Close modal">${icon('x', 'icon-sm')}</button>
        </div>
        ${bodyHtml}
      </div>
    `;
    modalRoot.classList.add('open');
    modalRoot.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    modalRoot.classList.remove('open');
    modalRoot.setAttribute('aria-hidden', 'true');
    modalRoot.innerHTML = '';
  }

  function navItemsForRole(role) {
    const state = window.STORE.getState();
    const pendingLeaves = state.leaveRequests.filter((l) => l.status === 'Pending').length;
    const defaulters = window.STORE.getClassOverview().defaulters.length;

    if (role === 'hod') {
      const pendingTeachers = (state.pendingTeachers || []).filter((t) => t.status === 'Pending').length;
      return [
        { id: 'dashboard', label: 'HOD Dashboard', icon: 'building' },
<<<<<<< HEAD
        { id: 'daily-reports', label: 'Daily Attendance Reports', icon: 'file-check' },
=======
>>>>>>> origin/main
        { id: 'faculty', label: 'Faculty & Subjects', icon: 'users', badge: pendingTeachers || null },
        { id: 'timetable', label: 'Timetable Editor', icon: 'sliders' },
        { id: 'classes', label: 'Class Reports & DB', icon: 'award' },
        { id: 'notices', label: 'Notices', icon: 'bell' }
      ];
    }
    if (role === 'student') {
      return [
        { id: 'dashboard', label: 'Dashboard', icon: 'home' },
        { id: 'presenty', label: 'My Presenty', icon: 'check-square' },
        { id: 'timetable', label: 'Lecture Timetable', icon: 'calendar' },
        { id: 'reports', label: 'College Reports', icon: 'file-text' }
      ];
    }
    if (role === 'teacher') {
      const activeTeacher = window.STORE.getTeacher(window.STORE.getPrefs().teacherId);
      const isCT = activeTeacher?.isClassTeacher;
      const pendingStudents = (state.pendingStudents || []).filter((s) => s.status === 'Pending').length;
      const ctBadge = isCT ? (pendingLeaves + pendingStudents) : 0;
      return [
        { id: 'dashboard', label: 'Dashboard', icon: 'home' },
<<<<<<< HEAD
        { id: 'smart', label: 'Smart Attendance', icon: 'sparkles' },
=======
>>>>>>> origin/main
        { id: 'mark', label: 'Mark Presenty', icon: 'check-square' },
        { id: 'timetable', label: 'My Timetable', icon: 'calendar' },
        { id: 'students', label: isCT ? 'Students & Approvals' : 'Class Directory', icon: 'users', badge: ctBadge || null },
        { id: 'reports', label: 'College Reports', icon: 'file-text', badge: defaulters || null }
      ];
    }
    return [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'presenty', label: "Ward's Presenty", icon: 'user-check' },
      { id: 'timetable', label: "Ward's Timetable", icon: 'calendar' },
      { id: 'reports', label: 'College Reports', icon: 'file-text' }
    ];
  }

  function pageTitleFor(role, page) {
    const map = {
      hod: {
        dashboard: ['HOD Dashboard', 'Control all subject teachers, assign Class Teacher & oversee department'],
<<<<<<< HEAD
        'daily-reports': ['Daily Attendance Reports', 'PVG College daily absent lists, history, PDF/Excel export & audit trail'],
=======
>>>>>>> origin/main
        faculty: ['Faculty & Subject Control', 'Add teachers, verify applications & reassign subjects'],
        timetable: ['Timetable & College Hours Editor', 'HOD-only control for shifts, breaks, lectures & practicals'],
        classes: ['Class Progress, DB & IDs', 'All-subject master report, SQLite database & student passwords'],
        notices: ['Department Notices', 'Publish circulars for faculty, students & parents']
      },
      student: {
        dashboard: ['Student Dashboard', 'Personal presenty, lectures & academic reports'],
        presenty: ['My Presenty', 'Attendance calendar, calculator & lecture log'],
        timetable: ['Lecture Timetable', 'Weekly schedule, rooms & faculty'],
        reports: ['College Reports', 'Attendance summary, marks, exams, fees & notices']
      },
      teacher: {
        dashboard: ['Faculty Dashboard', 'Class overview, schedule & defaulter alerts'],
<<<<<<< HEAD
        smart: ['Smart Attendance Upload', 'Upload JPG/PNG/PDF sheet → OCR verify → Daily Absent Report'],
=======
>>>>>>> origin/main
        mark: ['Mark Presenty', 'Live roll call — syncs instantly to Students & Parents'],
        timetable: ['Teaching Timetable', 'Assigned lectures & Division A schedule'],
        students: ['Students & Leave Queue', 'Directory, parent contacts & approvals'],
        reports: ['College Reports', 'All-subject progress, register, defaulters & marks']
      },
      parent: {
        dashboard: ['Parent Dashboard', 'Track your ward’s daily presenty & progress'],
        presenty: ["Ward's Presenty", 'Monthly calendar, absences & leave notes'],
        timetable: ["Ward's Timetable", 'Daily lecture hours & faculty schedule'],
        reports: ['College Reports', 'Report card, exams, fees, library & notices']
      }
    };
    return (map[role] && map[role][page]) || ['CampusPulse', ''];
  }

  function fieldErrHtml(name) {
    return ui.regErrors[name] ? `<div class="field-error">${S.esc(ui.regErrors[name])}</div>` : '';
  }
  function invCls(name) {
    return ui.regErrors[name] ? 'invalid' : '';
  }
  function rv(name, fallback = '') {
    return S.esc(ui.regValues[name] !== undefined ? ui.regValues[name] : fallback);
  }

  function renderAuthRightPanel() {
    const meta = window.STORE.getState().meta;
    const hod = window.STORE.getState().hod || D.HOD_PROFILE;
    const classTeacher = window.STORE.getClassTeacher();
    const pendingStudentsCount = (window.STORE.getState().pendingStudents || []).filter((r) => r.status === 'Pending').length;
    const pendingTeachersCount = (window.STORE.getState().pendingTeachers || []).filter((r) => r.status === 'Pending').length;
    const errHtml = ui.authError ? `<div class="auth-error mb-2">${icon('alert-triangle', 'icon-sm')}<span>${S.esc(ui.authError)}</span></div>` : '';
    const backBtn = `<button type="button" class="btn btn-sm" data-action="auth-nav" data-view="roles">${icon('chevron-left', 'icon-sm')} All Roles</button>`;

    if (ui.authView === 'login-hod') {
      document.documentElement.setAttribute('data-role', 'hod');
      return `
        <div class="auth-card">
          <div class="row-between mb-3">${backBtn}<span class="badge badge-accent">HOD Authentication</span></div>
          <div class="auth-role-header">
            <div class="auth-role-badge">${icon('building', 'icon-lg')}</div>
            <div>
              <h2>HOD Sign In</h2>
              <div class="text-xs text-muted">${S.esc(hod.department)} · Verify teachers &amp; assign Class Teacher</div>
            </div>
          </div>
          ${errHtml}
          <form id="hod-login-form" class="stack" style="gap:12px;">
            <div class="field">
              <label for="hod-id">HOD Email / ID</label>
              <input id="hod-id" class="input" type="text" placeholder="hod.comp@vidyatech.edu" autocomplete="username" required />
            </div>
            <div class="field">
              <label for="hod-pwd">Password</label>
              <input id="hod-pwd" class="input" type="password" placeholder="Enter HOD password" autocomplete="current-password" required />
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">${icon('lock', 'icon-sm')} Sign In to HOD Console</button>
          </form>
          <div class="mt-3 text-xs text-muted">
            Demo credentials (click to fill):
            <div class="mt-1">
              <button type="button" class="cred-chip" data-action="fill-role-cred" data-target="hod" data-id="${S.esc(hod.email)}" data-pwd="${S.esc(hod.password || 'hod123')}">
                <strong>${S.esc(hod.email)}</strong> / <code>${S.esc(hod.password || 'hod123')}</code>
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (ui.authView === 'login-teacher') {
      document.documentElement.setAttribute('data-role', 'teacher');
      const teachers = window.STORE.getTeachers().filter((t) => t.status !== 'Inactive');
      return `
        <div class="auth-card">
          <div class="row-between mb-3">${backBtn}<span class="badge badge-present">Faculty Sign In</span></div>
          <div class="auth-role-header">
            <div class="auth-role-badge">${icon('users', 'icon-lg')}</div>
            <div>
              <h2>Teacher Sign In</h2>
              <div class="text-xs text-muted">Class Teacher &amp; Subject Teachers · Mark presenty &amp; verify students</div>
            </div>
          </div>
          ${errHtml}
          <form id="teacher-login-form" class="stack" style="gap:12px;">
            <div class="field">
              <label for="tr-id">College Email / Employee Code</label>
              <input id="tr-id" class="input" type="text" placeholder="e.g. m.deshmukh@vidyatech.edu" autocomplete="username" required />
            </div>
            <div class="field">
              <label for="tr-pwd">Password</label>
              <input id="tr-pwd" class="input" type="password" placeholder="Enter faculty password" autocomplete="current-password" required />
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">${icon('lock', 'icon-sm')} Sign In to Teacher Portal</button>
          </form>
          <div class="login-divider" style="margin:16px 0;">New Faculty?</div>
          <button type="button" class="btn btn-soft" style="width:100%;" data-action="auth-nav" data-view="register-teacher">${icon('user-plus', 'icon-sm')} Register as New Teacher (HOD Approval)</button>
          <div class="mt-3 text-xs text-muted" style="text-align:center;">
            ${icon('lock', 'icon-sm')} Teachers must sign in using their own College Email / Employee Code &amp; Password. Forgot credentials? Contact HOD.
          </div>
        </div>
      `;
    }

    if (ui.authView === 'login-parent') {
      document.documentElement.setAttribute('data-role', 'parent');
      const sampleStudents = window.STORE.getStudents().slice(0, 4);
      return `
        <div class="auth-card">
          <div class="row-between mb-3">${backBtn}<span class="badge badge-late">Parent / Guardian</span></div>
          <div class="auth-role-header">
            <div class="auth-role-badge">${icon('user-check', 'icon-lg')}</div>
            <div>
              <h2>Parent Sign In</h2>
              <div class="text-xs text-muted">Track your ward's daily presenty, timetable &amp; alerts</div>
            </div>
          </div>
          ${errHtml}
          <form id="parent-login-form" class="stack" style="gap:12px;">
            <div class="field">
              <label for="pr-id">Ward Roll No / Parent Email / Mobile</label>
              <input id="pr-id" class="input" type="text" placeholder="e.g. CS-501 or rajesh.kulkarni@mail.com" autocomplete="username" required />
            </div>
            <div class="field">
              <label for="pr-pwd">Password</label>
              <input id="pr-pwd" class="input" type="password" placeholder="Enter parent password" autocomplete="current-password" required />
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">${icon('lock', 'icon-sm')} Sign In to Parent Portal</button>
          </form>
          <div class="mt-3 text-xs text-muted">
            Demo parent accounts (default password: <code>parent123</code>):
            <div class="cred-hint-grid">
              ${sampleStudents.map((s) => {
                const pwd = (window.STORE.getState().parentPasswords || {})[s.id] || 'parent123';
                return `<button type="button" class="cred-chip" data-action="fill-role-cred" data-target="parent" data-id="${S.esc(s.rollNo)}" data-pwd="${S.esc(pwd)}"><strong>${S.esc(s.rollNo)}</strong> · ${S.esc(s.parentName.split(' ')[0])}<br/><span class="text-muted">Ward: ${S.esc(s.name.split(' ')[0])}</span></button>`;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (ui.authView === 'login-student') {
      document.documentElement.setAttribute('data-role', 'student');
      const sampleStudents = window.STORE.getStudents().slice(0, 4);
      return `
        <div class="auth-card">
          <div class="row-between mb-3">${backBtn}<span class="badge badge-accent">Private Student Login</span></div>
          <div class="auth-role-header">
            <div class="auth-role-badge">${icon('graduation-cap', 'icon-lg')}</div>
            <div>
              <h2>Student Sign In</h2>
              <div class="text-xs text-muted">Access only your own presenty, timetable &amp; reports</div>
            </div>
          </div>
          ${errHtml}
          <form id="student-login-form" class="stack" style="gap:12px;">
            <div class="field">
              <label for="st-login-id">Student ID / Roll No / Email</label>
              <input id="st-login-id" class="input" type="text" placeholder="e.g. CS-501" autocomplete="username" required />
            </div>
            <div class="field">
              <label for="st-login-pwd">Password</label>
              <input id="st-login-pwd" class="input" type="password" placeholder="Enter your password" autocomplete="current-password" required />
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">${icon('lock', 'icon-sm')} Sign In to My Dashboard</button>
          </form>
          <div class="login-divider" style="margin:16px 0;">New Student?</div>
          <button type="button" class="btn btn-soft" style="width:100%;" data-action="auth-nav" data-view="register-student">${icon('user-plus', 'icon-sm')} Register as New Student (Class Teacher Approval)</button>
          <div class="mt-3 text-xs text-muted">
            Demo student IDs (default password: <code>pass123</code>):
            <div class="cred-hint-grid">
              ${sampleStudents.map((s) => {
                const pwd = window.STORE.getStudentPassword(s.id);
                return `<button type="button" class="cred-chip" data-action="fill-role-cred" data-target="student" data-id="${S.esc(s.rollNo)}" data-pwd="${S.esc(pwd)}"><strong>${S.esc(s.rollNo)}</strong> · ${S.esc(s.name.split(' ')[0])}</button>`;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (ui.authView === 'register-student') {
      document.documentElement.setAttribute('data-role', 'student');
      if (ui.regSuccess) {
        return `
          <div class="auth-card">
            <div class="alert alert-success mb-3">
              ${icon('check-circle')}
              <div class="alert-body">
                <div class="alert-title">Registration Submitted for Verification</div>
                ${S.esc(ui.regSuccess)}
              </div>
            </div>
            <p class="text-sm text-secondary mb-3">
              Your details will be carefully verified by Class Teacher <strong>${S.esc(classTeacher.name)}</strong>.
              Once approved, you can sign in to your private dashboard using your Roll No and password.
            </p>
            <div class="row-wrap">
              <button type="button" class="btn btn-primary" data-action="auth-nav" data-view="login-student">Go to Student Sign In</button>
              <button type="button" class="btn" data-action="auth-nav" data-view="roles">Back to All Roles</button>
            </div>
          </div>
        `;
      }
      return `
        <div class="auth-card">
          <div class="row-between mb-3">${backBtn}<span class="badge badge-info">Class Teacher Verification</span></div>
          <div class="auth-role-header">
            <div class="auth-role-badge">${icon('user-plus', 'icon-lg')}</div>
            <div>
              <h2>New Student Registration</h2>
              <div class="text-xs text-muted">Enter real &amp; accurate details — verified by ${S.esc(classTeacher.name)}</div>
            </div>
          </div>
          <form id="register-student-form" class="stack" style="gap:10px;" novalidate>
            <div class="grid grid-2">
              <div class="field">
                <label for="rs-name">Full Legal Name *</label>
                <input id="rs-name" class="input ${invCls('name')}" type="text" value="${rv('name')}" placeholder="First Last" required />
                ${fieldErrHtml('name')}
              </div>
              <div class="field">
                <label for="rs-roll">Roll No / Student ID *</label>
                <input id="rs-roll" class="input ${invCls('rollNo')}" type="text" value="${rv('rollNo')}" placeholder="CS-510" required />
                ${fieldErrHtml('rollNo')}
              </div>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label for="rs-email">Student Email *</label>
                <input id="rs-email" class="input ${invCls('email')}" type="email" value="${rv('email')}" placeholder="name@vidyatech.edu" required />
                ${fieldErrHtml('email')}
              </div>
              <div class="field">
                <label for="rs-phone">Student Mobile (10 digits) *</label>
                <input id="rs-phone" class="input ${invCls('phone')}" type="tel" value="${rv('phone')}" placeholder="9876543210" required />
                ${fieldErrHtml('phone')}
              </div>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label for="rs-dob">Date of Birth *</label>
                <input id="rs-dob" class="input ${invCls('dob')}" type="date" value="${rv('dob')}" required />
                ${fieldErrHtml('dob')}
              </div>
              <div class="field">
                <label for="rs-gender">Gender *</label>
                <select id="rs-gender" class="select">
                  <option value="Female" ${ui.regValues.gender === 'Female' ? 'selected' : ''}>Female</option>
                  <option value="Male" ${ui.regValues.gender === 'Male' ? 'selected' : ''}>Male</option>
                  <option value="Other" ${ui.regValues.gender === 'Other' ? 'selected' : ''}>Other</option>
                </select>
              </div>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label for="rs-pname">Parent / Guardian Name *</label>
                <input id="rs-pname" class="input ${invCls('parentName')}" type="text" value="${rv('parentName')}" placeholder="Full name" required />
                ${fieldErrHtml('parentName')}
              </div>
              <div class="field">
                <label for="rs-prel">Relation *</label>
                <select id="rs-prel" class="select">
                  <option value="Father" ${ui.regValues.parentRelation === 'Father' ? 'selected' : ''}>Father</option>
                  <option value="Mother" ${ui.regValues.parentRelation === 'Mother' ? 'selected' : ''}>Mother</option>
                  <option value="Guardian" ${ui.regValues.parentRelation === 'Guardian' ? 'selected' : ''}>Guardian</option>
                </select>
              </div>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label for="rs-pphone">Parent Mobile (must differ) *</label>
                <input id="rs-pphone" class="input ${invCls('parentPhone')}" type="tel" value="${rv('parentPhone')}" placeholder="9822001122" required />
                ${fieldErrHtml('parentPhone')}
              </div>
              <div class="field">
                <label for="rs-pemail">Parent Email *</label>
                <input id="rs-pemail" class="input ${invCls('parentEmail')}" type="email" value="${rv('parentEmail')}" placeholder="parent@mail.com" required />
                ${fieldErrHtml('parentEmail')}
              </div>
            </div>
            <div class="field">
              <label for="rs-addr">Full Residential Address *</label>
              <input id="rs-addr" class="input ${invCls('address')}" type="text" value="${rv('address')}" placeholder="Flat/House, Street, City, State, PIN" required />
              ${fieldErrHtml('address')}
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label for="rs-pwd">Create Password (min 6) *</label>
                <input id="rs-pwd" class="input ${invCls('password')}" type="password" placeholder="At least 6 characters" required />
                ${fieldErrHtml('password')}
              </div>
              <div class="field">
                <label for="rs-cpwd">Confirm Password *</label>
                <input id="rs-cpwd" class="input ${invCls('confirmPassword')}" type="password" placeholder="Re-enter password" required />
                ${fieldErrHtml('confirmPassword')}
              </div>
            </div>
            <label class="row text-xs text-secondary" style="cursor:pointer;align-items:flex-start;margin-top:2px;">
              <input type="checkbox" id="rs-decl" ${ui.regValues.declaration ? 'checked' : ''} style="margin-top:2px;" />
              <span>I solemnly confirm all student &amp; parent details above are <strong>real, valid, and correct</strong>. I understand my Class Teacher will verify them before activating my account.</span>
            </label>
            ${fieldErrHtml('declaration')}
            <button type="submit" class="btn btn-primary" style="width:100%;">${icon('send', 'icon-sm')} Submit Registration for Verification</button>
          </form>
          <div class="text-xs text-muted mt-2" style="text-align:center;">
            Already approved? <a href="#" data-action="auth-nav" data-view="login-student">Sign in here</a>
          </div>
        </div>
      `;
    }

    if (ui.authView === 'register-teacher') {
      document.documentElement.setAttribute('data-role', 'teacher');
      if (ui.regSuccess) {
        return `
          <div class="auth-card">
            <div class="alert alert-success mb-3">
              ${icon('check-circle')}
              <div class="alert-body">
                <div class="alert-title">Faculty Registration Submitted to HOD</div>
                ${S.esc(ui.regSuccess)}
              </div>
            </div>
            <p class="text-sm text-secondary mb-3">
              HOD <strong>${S.esc(hod.name)}</strong> will verify your employee code, qualifications, and contact details before approving your faculty login.
            </p>
            <div class="row-wrap">
              <button type="button" class="btn btn-primary" data-action="auth-nav" data-view="login-teacher">Go to Teacher Sign In</button>
              <button type="button" class="btn" data-action="auth-nav" data-view="roles">Back to All Roles</button>
            </div>
          </div>
        `;
      }
      return `
        <div class="auth-card">
          <div class="row-between mb-3">${backBtn}<span class="badge badge-info">HOD Verification</span></div>
          <div class="auth-role-header">
            <div class="auth-role-badge">${icon('user-plus', 'icon-lg')}</div>
            <div>
              <h2>New Teacher Registration</h2>
              <div class="text-xs text-muted">Enter real faculty credentials — verified by HOD ${S.esc(hod.name)}</div>
            </div>
          </div>
          <form id="register-teacher-form" class="stack" style="gap:10px;" novalidate>
            <div class="grid grid-2">
              <div class="field">
                <label for="rt-name">Full Legal Name *</label>
                <input id="rt-name" class="input ${invCls('name')}" type="text" value="${rv('name')}" placeholder="Prof. First Last" required />
                ${fieldErrHtml('name')}
              </div>
              <div class="field">
                <label for="rt-code">Employee Code *</label>
                <input id="rt-code" class="input ${invCls('employeeCode')}" type="text" value="${rv('employeeCode')}" placeholder="FAC-2026-18" required />
                ${fieldErrHtml('employeeCode')}
              </div>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label for="rt-desig">Designation *</label>
                <select id="rt-desig" class="select">
                  <option value="Assistant Professor" ${ui.regValues.designation === 'Assistant Professor' ? 'selected' : ''}>Assistant Professor</option>
                  <option value="Associate Professor" ${ui.regValues.designation === 'Associate Professor' ? 'selected' : ''}>Associate Professor</option>
                  <option value="Professor" ${ui.regValues.designation === 'Professor' ? 'selected' : ''}>Professor</option>
                  <option value="Lecturer" ${ui.regValues.designation === 'Lecturer' ? 'selected' : ''}>Lecturer</option>
                </select>
              </div>
              <div class="field">
                <label for="rt-dept">Department *</label>
                <input id="rt-dept" class="input" type="text" value="${rv('department', 'Computer Engineering')}" required />
              </div>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label for="rt-qual">Highest Qualification *</label>
                <input id="rt-qual" class="input ${invCls('qualification')}" type="text" value="${rv('qualification')}" placeholder="M.Tech CSE / Ph.D." required />
                ${fieldErrHtml('qualification')}
              </div>
              <div class="field">
                <label for="rt-exp">Experience (Years) *</label>
                <input id="rt-exp" class="input ${invCls('experience')}" type="number" min="0" max="45" value="${rv('experience')}" placeholder="e.g. 5" required />
                ${fieldErrHtml('experience')}
              </div>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label for="rt-email">Official College Email *</label>
                <input id="rt-email" class="input ${invCls('email')}" type="email" value="${rv('email')}" placeholder="faculty@vidyatech.edu" required />
                ${fieldErrHtml('email')}
              </div>
              <div class="field">
                <label for="rt-phone">Mobile Number (10 digits) *</label>
                <input id="rt-phone" class="input ${invCls('phone')}" type="tel" value="${rv('phone')}" placeholder="9820144590" required />
                ${fieldErrHtml('phone')}
              </div>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label for="rt-office">Preferred Cabin / Block</label>
                <input id="rt-office" class="input" type="text" value="${rv('office')}" placeholder="Block A, Cabin 316" />
              </div>
              <div class="field">
                <label for="rt-subj">Preferred Subjects</label>
                <input id="rt-subj" class="input" type="text" value="${rv('preferredSubjects')}" placeholder="DSA, OS, DBMS..." />
              </div>
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label for="rt-pwd">Create Password (min 6) *</label>
                <input id="rt-pwd" class="input ${invCls('password')}" type="password" placeholder="At least 6 characters" required />
                ${fieldErrHtml('password')}
              </div>
              <div class="field">
                <label for="rt-cpwd">Confirm Password *</label>
                <input id="rt-cpwd" class="input ${invCls('confirmPassword')}" type="password" placeholder="Re-enter password" required />
                ${fieldErrHtml('confirmPassword')}
              </div>
            </div>
            <label class="row text-xs text-secondary" style="cursor:pointer;align-items:flex-start;margin-top:2px;">
              <input type="checkbox" id="rt-decl" ${ui.regValues.declaration ? 'checked' : ''} style="margin-top:2px;" />
              <span>I confirm all faculty identity, qualification, and contact details above are <strong>real, valid, and accurate</strong>. I understand HOD approval is required before signing in.</span>
            </label>
            ${fieldErrHtml('declaration')}
            <button type="submit" class="btn btn-primary" style="width:100%;">${icon('send', 'icon-sm')} Submit Faculty Application to HOD</button>
          </form>
          <div class="text-xs text-muted mt-2" style="text-align:center;">
            Already approved? <a href="#" data-action="auth-nav" data-view="login-teacher">Sign in here</a>
          </div>
        </div>
      `;
    }

    // Default: Role Selector Screen
    document.documentElement.setAttribute('data-role', 'student');
    return `
      <div>
        <h2>Select your role to sign in</h2>
        <p class="subtitle">Every role has its own dedicated login screen. New students &amp; teachers can register for verification.</p>

        <div class="role-card-list">
          <button type="button" class="role-entry-card hod" data-action="auth-nav" data-view="login-hod">
            <div class="role-entry-icon">${icon('building', 'icon-lg')}</div>
            <div class="role-entry-body">
              <div class="role-entry-title">HOD Console ${pendingTeachersCount ? `<span class="badge badge-late">${pendingTeachersCount} to verify</span>` : `<span class="badge badge-accent">Login</span>`}</div>
              <div class="role-entry-meta">${S.esc(hod.name)} · Verify teachers, assign Class Teacher &amp; oversee dept</div>
            </div>
            <div class="role-entry-arrow">${icon('chevron-right')}</div>
          </button>

          <button type="button" class="role-entry-card teacher" data-action="auth-nav" data-view="login-teacher">
            <div class="role-entry-icon">${icon('users', 'icon-lg')}</div>
            <div class="role-entry-body">
              <div class="role-entry-title">Teacher Portal ${pendingStudentsCount ? `<span class="badge badge-late">${pendingStudentsCount} to verify</span>` : `<span class="class-teacher-crown">${icon('crown', 'icon-sm')} Login</span>`}</div>
              <div class="role-entry-meta">Class Teacher (${S.esc(classTeacher.name.replace('Prof. ', ''))}) &amp; Subject Teachers</div>
            </div>
            <div class="role-entry-arrow">${icon('chevron-right')}</div>
          </button>

          <button type="button" class="role-entry-card parent" data-action="auth-nav" data-view="login-parent">
            <div class="role-entry-icon">${icon('user-check', 'icon-lg')}</div>
            <div class="role-entry-body">
              <div class="role-entry-title">Parent Portal <span class="badge badge-neutral">Login</span></div>
              <div class="role-entry-meta">Monitor your ward's daily presenty, timetable &amp; report card</div>
            </div>
            <div class="role-entry-arrow">${icon('chevron-right')}</div>
          </button>

          <button type="button" class="role-entry-card student" data-action="auth-nav" data-view="login-student">
            <div class="role-entry-icon">${icon('lock', 'icon-lg')}</div>
            <div class="role-entry-body">
              <div class="role-entry-title">Student Portal <span class="badge badge-accent">ID &amp; Password</span></div>
              <div class="role-entry-meta">Private login — access only your own presenty &amp; reports</div>
            </div>
            <div class="role-entry-arrow">${icon('chevron-right')}</div>
          </button>
        </div>

        <div class="login-divider">New to ${S.esc(meta.collegeName.split(' ')[0])}? Register Account</div>

        <div class="grid grid-2">
          <button type="button" class="btn btn-soft" data-action="auth-nav" data-view="register-student">
            ${icon('user-plus', 'icon-sm')} New Student Registration
          </button>
          <button type="button" class="btn" data-action="auth-nav" data-view="register-teacher">
            ${icon('user-plus', 'icon-sm')} New Teacher Registration
          </button>
        </div>
        <div class="text-xs text-muted mt-2" style="text-align:center;">
          All registrations require real, valid info checked by the <strong>Class Teacher</strong> (students) or <strong>HOD</strong> (teachers).
        </div>
      </div>
    `;
  }

  function renderLoginScreen() {
    const meta = window.STORE.getState().meta;
    const overview = window.STORE.getClassOverview();
    const teachersCount = window.STORE.getTeachers().length;
    const studentsCount = window.STORE.getStudents().length;

    return `
      <div class="login-shell">
        <div class="login-hero">
          <div class="login-hero-content">
            <div class="brand-mark">
              <span class="brand-icon">${icon('graduation-cap', 'icon-lg')}</span>
              <div>
                <div>CampusPulse</div>
                <div style="font-size:11.5px;font-weight:500;color:#94A3B8;">${S.esc(meta.collegeName)}</div>
              </div>
            </div>
            <h1>Verified college presenty, timetables &amp; academic reports.</h1>
            <p class="lead">
              Dedicated login screens for <strong>HOD</strong>, <strong>teachers</strong>, <strong>parents</strong>, and <strong>students</strong>.
              New student registrations are verified by the Class Teacher; new teacher applications are verified by the HOD.
            </p>
            <div class="login-highlights">
              <div class="login-stat">
                <strong>${teachersCount}</strong>
                <span>Verified Faculty</span>
              </div>
              <div class="login-stat">
                <strong>${studentsCount}</strong>
                <span>Verified Students</span>
              </div>
              <div class="login-stat">
                <strong>${overview.avgPct}%</strong>
                <span>Avg Class Presenty</span>
              </div>
            </div>
          </div>
<<<<<<< HEAD
          <div class="login-hero-footer" style="flex-wrap:wrap;gap:8px;">
            <span>${S.esc(meta.program)} · ${S.esc(meta.semester)}</span>
            <span>Developed by <strong>Shubham Narendrabahadur Singh</strong> · AY ${S.esc(meta.academicYear)}</span>
=======
          <div class="login-hero-footer">
            <span>${S.esc(meta.program)} · ${S.esc(meta.semester)}</span>
            <span>AY ${S.esc(meta.academicYear)}</span>
>>>>>>> origin/main
          </div>
        </div>

        <div class="login-panel">
          <div class="login-card" style="${ui.authView.startsWith('register-') ? 'max-width:560px;' : ''}">
            ${renderAuthRightPanel()}
          </div>
        </div>
<<<<<<< HEAD
=======
        <footer class="site-credit-footer">
          <div><strong>Developed by Shubham Narendrabahadur Singh</strong></div>
          <div>CampusPulse · PVG College of Science and Commerce</div>
          <div>© 2026 Shubham Narendrabahadur Singh. All Rights Reserved.</div>
          <div class="site-credit-note">Unauthorized copying, reproduction, modification, distribution, or commercial use without prior permission is prohibited.</div>
        </footer>
>>>>>>> origin/main
      </div>
    `;
  }

  function renderPortalShell(prefs) {
    const role = prefs.role;
    const navItems = navItemsForRole(role);
    if (!navItems.some((i) => i.id === ui.page)) ui.page = 'dashboard';

    const [title, subtitle] = pageTitleFor(role, ui.page);
    const meta = window.STORE.getState().meta;
    const hod = window.STORE.getState().hod || D.HOD_PROFILE;
    const activeStudent = window.STORE.getStudent(prefs.studentId);
    const activeTeacher = window.STORE.getTeacher(prefs.teacherId) || window.STORE.getClassTeacher();

    const roleLabel = role === 'hod' ? 'HOD Console'
      : (role === 'student' ? 'Student Portal (Private)'
      : (role === 'teacher' ? (activeTeacher.isClassTeacher ? 'Class Teacher Portal' : 'Subject Teacher Portal') : 'Parent Portal'));
    const roleIcon = role === 'hod' ? 'building'
      : (role === 'student' ? 'lock'
      : (role === 'teacher' ? (activeTeacher.isClassTeacher ? 'crown' : 'users') : 'user-check'));

    const userName = role === 'hod' ? hod.name
      : (role === 'teacher' ? activeTeacher.name
      : (role === 'parent' ? activeStudent.parentName : activeStudent.name));
    const userSub = role === 'hod' ? 'Head of Department'
      : (role === 'teacher' ? (activeTeacher.isClassTeacher ? 'Class Teacher · Div A' : 'Subject Teacher')
      : (role === 'parent' ? `Parent of ${activeStudent.name.split(' ')[0]}` : `${activeStudent.rollNo} · Verified Login`));
    const userInitials = role === 'hod' ? hod.initials
      : (role === 'teacher' ? activeTeacher.initials
      : (role === 'parent' ? activeStudent.parentName.split(' ').map((w) => w[0]).join('').slice(0, 2) : activeStudent.initials));

    // Choose main view renderer
    const ctx = {
      role,
      studentId: prefs.studentId,
      teacherId: activeTeacher.id,
      ui
    };
    let contentHtml = '';
<<<<<<< HEAD
    if (role === 'hod') {
      contentHtml = ui.page === 'daily-reports'
        ? window.SMART_VIEWS.hodDailyReports(ctx)
        : window.HOD_VIEWS[ui.page](ctx);
    } else if (role === 'student') {
      contentHtml = window.STUDENT_VIEWS[ui.page](ctx);
    } else if (role === 'teacher') {
      contentHtml = ui.page === 'smart'
        ? window.SMART_VIEWS.teacherSmart(ctx)
        : window.TEACHER_VIEWS[ui.page](ctx);
    } else {
      contentHtml = window.PARENT_VIEWS[ui.page](ctx);
    }
=======
    if (role === 'hod') contentHtml = window.HOD_VIEWS[ui.page](ctx);
    else if (role === 'student') contentHtml = window.STUDENT_VIEWS[ui.page](ctx);
    else if (role === 'teacher') contentHtml = window.TEACHER_VIEWS[ui.page](ctx);
    else contentHtml = window.PARENT_VIEWS[ui.page](ctx);
>>>>>>> origin/main

    // STRICT isolation: Students, Teachers & Parents are locked strictly to their own authenticated account!
    let topbarSwitcher = '';
    if (role === 'parent') {
      topbarSwitcher = `<span class="badge badge-late hide-mobile">${icon('lock', 'icon-sm')} Ward: ${S.esc(activeStudent.rollNo)} Only</span>`;
    } else if (role === 'teacher') {
      topbarSwitcher = `<span class="badge badge-present hide-mobile">${icon('lock', 'icon-sm')} ${S.esc(activeTeacher.employeeCode || activeTeacher.id)} Only</span>`;
    } else if (role === 'student') {
      topbarSwitcher = `<span class="badge badge-accent hide-mobile">${icon('lock', 'icon-sm')} ${S.esc(activeStudent.rollNo)} Only</span>`;
    } else if (role === 'hod') {
      const db = window.STORE.getDbStatus();
      topbarSwitcher = `<span class="badge ${db.connected ? 'badge-present' : 'badge-neutral'} hide-mobile">${icon('shield', 'icon-sm')} ${db.connected ? 'SQLite DB Live' : 'Local Mode'}</span>`;
    }

    const sidebarFooterSwitch = role === 'hod' ? `
      <div class="text-xs text-muted font-semibold" style="padding:0 2px;">HOD Admin Quick View</div>
      <div class="quick-role-switch">
        <button type="button" class="quick-role-btn active" data-action="switch-role" data-role="hod">HOD</button>
        <button type="button" class="quick-role-btn" data-action="switch-role" data-role="teacher">Teacher</button>
        <button type="button" class="quick-role-btn" data-action="switch-role" data-role="parent">Parent</button>
      </div>
    ` : `
      <div class="text-xs text-muted" style="padding:5px 8px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);display:flex;align-items:center;gap:6px;">
        ${icon('lock', 'icon-sm')}
        <span>Locked to ${role === 'teacher' ? `<strong>${S.esc(activeTeacher.employeeCode || activeTeacher.id)}</strong>` : `<strong>${S.esc(activeStudent.rollNo)}</strong>`} (Sign out to switch)</span>
      </div>
    `;

    const dbQuickLink = role === 'hod' ? `
      <button type="button" class="nav-item" data-action="reset-demo">
        ${icon('refresh')}
        <span>Reset Demo Data</span>
      </button>
    ` : (role === 'student' ? `
      <button type="button" class="nav-item" data-action="open-change-pwd-modal">
        ${icon('key')}
        <span>Change Password</span>
      </button>
    ` : `
      <button type="button" class="nav-item" data-action="logout">
        ${icon('log-out')}
        <span>Switch Account (Sign Out)</span>
      </button>
    `);

    return `
      <div class="portal-shell">
        <div class="sidebar-backdrop ${ui.sidebarOpen ? 'open' : ''}" data-action="close-sidebar"></div>

        <aside class="sidebar ${ui.sidebarOpen ? 'open' : ''}" aria-label="Main navigation">
          <div class="sidebar-header">
            <div class="sidebar-brand">
              <span class="brand-icon">${icon('graduation-cap')}</span>
              <div>
                <div class="sidebar-brand-name">CampusPulse</div>
                <div class="sidebar-brand-sub">${S.esc(meta.semester)}</div>
              </div>
            </div>
            <button class="btn btn-icon btn-sm mobile-menu-btn" data-action="close-sidebar" aria-label="Close navigation">${icon('x', 'icon-sm')}</button>
          </div>

          <div class="role-pill-banner">
            ${icon(roleIcon, 'icon-sm')}
            <span>${roleLabel}</span>
          </div>

          <nav class="sidebar-nav">
            <div class="nav-section-label">Menu</div>
            ${navItems.map((item) => `
              <button type="button" class="nav-item ${ui.page === item.id ? 'active' : ''}" data-action="nav" data-page="${item.id}">
                ${icon(item.icon)}
                <span>${item.label}</span>
                ${item.badge ? `<span class="nav-badge">${item.badge}</span>` : ''}
              </button>
            `).join('')}

            <div class="nav-section-label" style="margin-top:10px;">Quick Tools</div>
            ${dbQuickLink}
          </nav>

          <div class="sidebar-footer">
            ${sidebarFooterSwitch}

            <div class="user-chip">
              <div class="avatar">${S.esc(userInitials)}</div>
              <div class="user-chip-info">
                <div class="user-chip-name">${S.esc(userName)}</div>
                <div class="user-chip-sub">${S.esc(userSub)}</div>
              </div>
              <button type="button" class="btn btn-icon btn-sm" data-action="logout" title="Sign out">${icon('log-out', 'icon-sm')}</button>
            </div>
          </div>
        </aside>

        <div class="main-area">
          <header class="topbar">
            <div class="topbar-left">
              <button type="button" class="btn btn-icon mobile-menu-btn" data-action="open-sidebar" aria-label="Open menu">${icon('menu')}</button>
              <div>
                <div class="topbar-title">${S.esc(title)}</div>
                <div class="topbar-sub hide-mobile">${S.esc(subtitle)}</div>
              </div>
            </div>
            <div class="topbar-right">
              ${topbarSwitcher}
              <button type="button" class="btn btn-icon" data-action="toggle-theme" title="Toggle dark/light theme" aria-label="Toggle theme">
                ${icon(prefs.theme === 'dark' ? 'sun' : 'moon', 'icon-sm')}
              </button>
            </div>
          </header>

          <main class="content-container">
            ${contentHtml}
<<<<<<< HEAD
            <footer class="no-print" style="margin-top:32px;padding-top:14px;border-top:1px solid var(--border);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--text-muted);">
              <span>${S.esc(meta.collegeName)} · CampusPulse Portal</span>
              <span>Developed by <strong style="color:var(--text-secondary);">Shubham Narendrabahadur Singh</strong></span>
            </footer>
          </main>
=======
          </main>
          <footer class="site-credit-footer portal-credit-footer">
            <div><strong>Developed by Shubham Narendrabahadur Singh</strong></div>
            <div>CampusPulse · PVG College of Science and Commerce</div>
            <div>© 2026 Shubham Narendrabahadur Singh. All Rights Reserved.</div>
            <div class="site-credit-note">Unauthorized copying, reproduction, modification, distribution, or commercial use without prior permission is prohibited.</div>
          </footer>
>>>>>>> origin/main
        </div>
      </div>
    `;
  }

  function render() {
    const prefs = window.STORE.getPrefs();
    // Guard: EVERY role must be authenticated
    const isRoleAuthed =
      (prefs.role === 'student' && prefs.studentAuthed) ||
      (prefs.role === 'teacher' && prefs.teacherAuthed) ||
      (prefs.role === 'parent' && prefs.parentAuthed) ||
      (prefs.role === 'hod' && prefs.hodAuthed);
    const safeRole = isRoleAuthed ? prefs.role : null;
    document.documentElement.setAttribute('data-theme', prefs.theme || 'light');
    if (safeRole) document.documentElement.setAttribute('data-role', safeRole);
    appEl.innerHTML = safeRole ? renderPortalShell({ ...prefs, role: safeRole }) : renderLoginScreen();
  }

  function showVerifyStudentModal(pendingId) {
    const req = (window.STORE.getState().pendingStudents || []).find((r) => r.id === pendingId);
    if (!req) return;
    openModal(`Verify Student Registration — ${req.rollNo}`, `
      <div class="stack" style="gap:14px;">
        <div class="verify-grid">
          <div><div class="verify-item-label">Full Legal Name</div><div class="verify-item-val">${S.esc(req.name)}</div></div>
          <div><div class="verify-item-label">Roll No / ID</div><div class="verify-item-val">${S.esc(req.rollNo)}</div></div>
          <div><div class="verify-item-label">Date of Birth &amp; Gender</div><div class="verify-item-val">${S.formatDisplayDate(req.dob)} · ${S.esc(req.gender)}</div></div>
          <div><div class="verify-item-label">Student Email</div><div class="verify-item-val">${S.esc(req.email)}</div></div>
          <div><div class="verify-item-label">Student Mobile</div><div class="verify-item-val">${S.esc(req.phone)}</div></div>
          <div><div class="verify-item-label">Parent / Guardian</div><div class="verify-item-val">${S.esc(req.parentName)} (${S.esc(req.parentRelation)})</div></div>
          <div><div class="verify-item-label">Parent Mobile</div><div class="verify-item-val">${S.esc(req.parentPhone)}</div></div>
          <div><div class="verify-item-label">Parent Email</div><div class="verify-item-val">${S.esc(req.parentEmail)}</div></div>
          <div style="grid-column:1 / -1;"><div class="verify-item-label">Residential Address</div><div class="verify-item-val">${S.esc(req.address)}</div></div>
        </div>

        <div class="checklist">
          <div class="font-bold text-sm">Mandatory Class Teacher Verification Checklist</div>
          <label><input type="checkbox" class="verify-chk" data-group="student" /><span>Student full name, Roll No (${S.esc(req.rollNo)}) &amp; DOB match college admission records.</span></label>
          <label><input type="checkbox" class="verify-chk" data-group="student" /><span>Student &amp; parent phone numbers are distinct, real, and reachable.</span></label>
          <label><input type="checkbox" class="verify-chk" data-group="student" /><span>Email addresses &amp; residential address appear valid and accurate.</span></label>
        </div>

        <div class="field">
          <label for="vs-reject-reason">Rejection Reason (required only if rejecting)</label>
          <input id="vs-reject-reason" class="input" type="text" placeholder="e.g. Invalid parent phone number or Roll No mismatch..." />
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-danger" data-action="reject-student-reg" data-id="${req.id}">${icon('x-circle', 'icon-sm')} Reject</button>
          <button type="button" class="btn btn-primary" id="approve-student-btn" data-action="approve-student-reg" data-id="${req.id}" disabled>${icon('check-circle', 'icon-sm')} Approve &amp; Activate Student</button>
        </div>
      </div>
    `, { wide: true });
  }

  function showVerifyTeacherModal(pendingId) {
    const req = (window.STORE.getState().pendingTeachers || []).find((r) => r.id === pendingId);
    if (!req) return;
    openModal(`Verify Teacher Registration — ${req.employeeCode}`, `
      <div class="stack" style="gap:14px;">
        <div class="verify-grid">
          <div><div class="verify-item-label">Full Legal Name</div><div class="verify-item-val">${S.esc(req.name)}</div></div>
          <div><div class="verify-item-label">Employee Code</div><div class="verify-item-val">${S.esc(req.employeeCode)}</div></div>
          <div><div class="verify-item-label">Designation</div><div class="verify-item-val">${S.esc(req.designation)}</div></div>
          <div><div class="verify-item-label">Department</div><div class="verify-item-val">${S.esc(req.department)}</div></div>
          <div><div class="verify-item-label">Qualification</div><div class="verify-item-val">${S.esc(req.qualification)}</div></div>
          <div><div class="verify-item-label">Experience</div><div class="verify-item-val">${req.experience} year(s)</div></div>
          <div><div class="verify-item-label">Official Email</div><div class="verify-item-val">${S.esc(req.email)}</div></div>
          <div><div class="verify-item-label">Mobile Number</div><div class="verify-item-val">${S.esc(req.phone)}</div></div>
          <div><div class="verify-item-label">Preferred Cabin</div><div class="verify-item-val">${S.esc(req.office || '—')}</div></div>
          <div><div class="verify-item-label">Preferred Subjects</div><div class="verify-item-val">${S.esc(req.preferredSubjects || '—')}</div></div>
        </div>

        <div class="checklist">
          <div class="font-bold text-sm">Mandatory HOD Verification Checklist</div>
          <label><input type="checkbox" class="verify-chk" data-group="teacher" /><span>Full name &amp; Employee Code (${S.esc(req.employeeCode)}) match HR appointment records.</span></label>
          <label><input type="checkbox" class="verify-chk" data-group="teacher" /><span>Qualification (${S.esc(req.qualification)}) &amp; experience (${req.experience} yrs) verified.</span></label>
          <label><input type="checkbox" class="verify-chk" data-group="teacher" /><span>Official college email &amp; contact number are valid and authentic.</span></label>
        </div>

        <div class="field">
          <label for="vt-reject-reason">Rejection Reason (required only if rejecting)</label>
          <input id="vt-reject-reason" class="input" type="text" placeholder="e.g. Employee code not found in HR list..." />
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-danger" data-action="reject-teacher-reg" data-id="${req.id}">${icon('x-circle', 'icon-sm')} Reject</button>
          <button type="button" class="btn btn-primary" id="approve-teacher-btn" data-action="approve-teacher-reg" data-id="${req.id}" disabled>${icon('check-circle', 'icon-sm')} Approve &amp; Activate Teacher</button>
        </div>
      </div>
    `, { wide: true });
  }

  function showStudentLoginModal() {
    openModal('Student Portal Sign-In', `
      <form id="student-login-modal-form" class="stack" style="gap:12px;">
        <div class="text-sm text-muted">Enter your personal Student ID (Roll No) and Password. You will only have access to your own dashboard, timetable, and reports.</div>
        <div id="student-modal-error"></div>
        <div class="field">
          <label for="stm-id">Student ID / Roll No</label>
          <input id="stm-id" class="input" type="text" placeholder="e.g. CS-501" autocomplete="username" required />
        </div>
        <div class="field">
          <label for="stm-pwd">Password</label>
          <input id="stm-pwd" class="input" type="password" placeholder="Enter your password" autocomplete="current-password" required />
        </div>
        <div class="text-xs text-muted">
          Demo credentials (default password: <code>pass123</code>): <strong>CS-501</strong> (Aarav), <strong>CS-502</strong> (Ananya), <strong>CS-503</strong> (Rohan), <strong>CS-505</strong> (Kabir)
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('lock', 'icon-sm')} Sign In</button>
        </div>
      </form>
    `);
    setTimeout(() => { document.getElementById('stm-id')?.focus(); }, 30);
  }

<<<<<<< HEAD
  function showAddClassModal() {
    const activeTeachers = window.STORE.getTeachers().filter((t) => t.status !== 'Inactive');
    openModal('Add New Class (FY / SY / TY / Any Program)', `
      <form id="add-class-form" class="stack" style="gap:12px;">
        <div class="field">
          <label for="ac-name">Full Class Name *</label>
          <input id="ac-name" class="input" type="text" placeholder="e.g. FY B.Sc. Data Science or M.Sc. CS Part I" required />
        </div>
        <div class="grid grid-2">
          <div class="field">
            <label for="ac-short">Short Label *</label>
            <input id="ac-short" class="input" type="text" placeholder="e.g. FY B.Sc. DS" required />
          </div>
          <div class="field">
            <label for="ac-year">Academic Year</label>
            <input id="ac-year" class="input" type="text" value="2026-27" required />
          </div>
        </div>
        <div class="field">
          <label for="ac-prog">Program / Stream</label>
          <input id="ac-prog" class="input" type="text" value="B.Sc. Computer Science" placeholder="B.Sc. CS, BCA, BBA, B.Com, M.Sc..." required />
        </div>
        <div class="field">
          <label for="ac-teacher">Assign Class Teacher (Optional)</label>
          <select id="ac-teacher" class="select">
            <option value="">— Assign Later —</option>
            ${activeTeachers.map((t) => `<option value="${t.id}">${S.esc(t.name)}</option>`).join('')}
          </select>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('plus', 'icon-sm')} Add Class</button>
        </div>
      </form>
    `);
  }

  function showAssignClassTeacherModal(teacherId) {
    const t = window.STORE.getTeacher(teacherId);
    if (!t) return;
    const classes = window.STORE.getClasses();
    const ctMap = window.STORE.getClassTeachersMap();
    openModal(`Assign Class Teacher — ${t.name}`, `
      <form id="assign-ct-form" class="stack" style="gap:12px;" data-teacher="${teacherId}">
        <div class="text-sm text-muted">Choose which class (FY, SY, TY, or custom class) <strong>${S.esc(t.name)}</strong> will serve as Class Teacher for:</div>
        <div class="field">
          <label for="act-class">Select Class *</label>
          <select id="act-class" class="select" required>
            ${classes.map((c) => {
              const curId = ctMap[c.id];
              const curT = curId ? window.STORE.getTeacher(curId) : null;
              return `<option value="${S.esc(c.id)}">${S.esc(c.shortName)} — ${S.esc(c.name)}${curT ? ` (Current: ${S.esc(curT.name)})` : ' (Unassigned)'}</option>`;
            }).join('')}
          </select>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('crown', 'icon-sm')} Assign as Class Teacher</button>
        </div>
      </form>
    `);
  }

=======
>>>>>>> origin/main
  function showAddTeacherModal() {
    openModal('Add New Subject Teacher', `
      <form id="add-teacher-form" class="stack" style="gap:12px;">
        <div class="field">
          <label for="at-name">Faculty Full Name</label>
          <input id="at-name" class="input" type="text" placeholder="e.g. Prof. Ritu Sharma" required />
        </div>
        <div class="grid grid-2">
          <div class="field">
            <label for="at-desig">Designation</label>
            <select id="at-desig" class="select">
              <option value="Assistant Professor">Assistant Professor</option>
              <option value="Associate Professor">Associate Professor</option>
              <option value="Lecturer">Lecturer</option>
              <option value="Professor">Professor</option>
            </select>
          </div>
          <div class="field">
            <label for="at-office">Cabin / Room</label>
            <input id="at-office" class="input" type="text" placeholder="Block A, Cabin 315" />
          </div>
        </div>
        <div class="grid grid-2">
          <div class="field">
            <label for="at-email">College Email</label>
            <input id="at-email" class="input" type="email" placeholder="r.sharma@vidyatech.edu" required />
          </div>
          <div class="field">
            <label for="at-phone">Phone Number</label>
            <input id="at-phone" class="input" type="text" placeholder="+91 98201 44590" />
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('user-plus', 'icon-sm')} Add Faculty</button>
        </div>
      </form>
    `);
  }

  function showResetStudentPwdModal(studentId) {
    const st = window.STORE.getStudent(studentId);
    openModal(`Reset Password — ${st.name}`, `
      <form id="reset-pwd-form" class="stack" style="gap:12px;" data-student="${studentId}">
        <div class="text-sm text-muted">Student ID: <strong>${S.esc(st.rollNo)}</strong> · Current password: <code>${S.esc(window.STORE.getStudentPassword(studentId))}</code></div>
        <div class="field">
          <label for="rp-new">New Password</label>
          <input id="rp-new" class="input" type="text" placeholder="Minimum 4 characters" minlength="4" required />
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('key', 'icon-sm')} Save Password</button>
        </div>
      </form>
    `);
  }

  function showChangeOwnPwdModal() {
    const prefs = window.STORE.getPrefs();
    const st = window.STORE.getStudent(prefs.studentId);
    openModal('Change My Student Password', `
      <form id="change-pwd-form" class="stack" style="gap:12px;">
        <div class="text-sm text-muted">Account: <strong>${S.esc(st.name)} (${S.esc(st.rollNo)})</strong></div>
        <div id="cp-error"></div>
        <div class="field">
          <label for="cp-curr">Current Password</label>
          <input id="cp-curr" class="input" type="password" required />
        </div>
        <div class="field">
          <label for="cp-new">New Password</label>
          <input id="cp-new" class="input" type="password" minlength="4" required />
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('key', 'icon-sm')} Update Password</button>
        </div>
      </form>
    `);
  }

  // Modal Builders
  function showLeaveModal() {
    const prefs = window.STORE.getPrefs();
    const st = window.STORE.getStudent(prefs.studentId);
    const isParent = prefs.role === 'parent';
    openModal(isParent ? 'Submit Absence Note / Leave Request' : 'Apply for Leave', `
      <form id="leave-form" class="stack" style="gap:12px;">
        <div class="text-sm text-muted">Student: <strong>${S.esc(st.name)} (${S.esc(st.rollNo)})</strong> · Reviewed by ${S.esc(window.STORE.getClassTeacher().name)}</div>
        <div class="grid grid-2">
          <div class="field">
            <label for="lr-from">From Date</label>
            <input id="lr-from" class="input" type="date" value="${todayStr}" required />
          </div>
          <div class="field">
            <label for="lr-to">To Date</label>
            <input id="lr-to" class="input" type="date" value="${todayStr}" required />
          </div>
        </div>
        <div class="field">
          <label for="lr-reason">Reason</label>
          <textarea id="lr-reason" class="textarea" placeholder="Medical leave, family event, college competition..." required></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('send', 'icon-sm')} Submit Request</button>
        </div>
      </form>
    `);
  }

  function showRemarkModal(studentId, defaultType = 'Note') {
    const st = window.STORE.getStudent(studentId);
    openModal(`Add Faculty Remark — ${st.name}`, `
      <form id="remark-form" class="stack" style="gap:12px;" data-student="${studentId}">
        <div class="text-sm text-muted">Visible immediately on <strong>${S.esc(st.name)}</strong>'s Student &amp; Parent portals (${S.esc(st.parentName)}).</div>
        <div class="field">
          <label for="rm-type">Remark Type</label>
          <select id="rm-type" class="select">
            <option value="Note" ${defaultType === 'Note' ? 'selected' : ''}>General Note</option>
            <option value="Positive" ${defaultType === 'Positive' ? 'selected' : ''}>Appreciation / Positive</option>
            <option value="Alert" ${defaultType === 'Alert' ? 'selected' : ''}>Attendance / Urgent Alert</option>
          </select>
        </div>
        <div class="field">
          <label for="rm-text">Message</label>
          <textarea id="rm-text" class="textarea" required placeholder="Write remark for student & parent...">${defaultType === 'Alert' ? `Attendance is currently below 75%. Requesting ${st.parentName} to ensure regular attendance and meet the Class Advisor this week.` : ''}</textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('send', 'icon-sm')} Post Remark</button>
        </div>
      </form>
    `);
  }

  function showNoticeModal() {
    openModal('Publish College Notice', `
      <form id="notice-form" class="stack" style="gap:12px;">
        <div class="field">
          <label for="nt-title">Title</label>
          <input id="nt-title" class="input" type="text" placeholder="e.g. Remedial DSA Class Scheduled" required />
        </div>
        <div class="grid grid-2">
          <div class="field">
            <label for="nt-cat">Category</label>
            <select id="nt-cat" class="select">
              <option value="Academic">Academic</option>
              <option value="Exam">Exam</option>
              <option value="Event">Event / PTM</option>
              <option value="Lab">Lab</option>
            </select>
          </div>
          <div class="field">
            <label for="nt-aud">Audience</label>
            <select id="nt-aud" class="select">
              <option value="All">All (Students &amp; Parents)</option>
              <option value="Students">Students</option>
              <option value="Parents">Parents</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="nt-body">Announcement Details</label>
          <textarea id="nt-body" class="textarea" required placeholder="Provide complete details, date, time, venue..."></textarea>
        </div>
        <label class="row text-sm" style="cursor:pointer;">
          <input type="checkbox" id="nt-pin" /> Pin this notice at the top
        </label>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('bell', 'icon-sm')} Publish Notice</button>
        </div>
      </form>
    `);
  }

  function showSlotModal(slotId = null) {
    const sl = slotId ? window.STORE.getRegularSlots().find((s) => s.id === slotId) : null;
    openModal(sl ? 'Edit Time Slot / Break' : 'Add Time Slot / Break', `
      <form id="slot-form" class="stack" style="gap:12px;" data-slot="${sl ? sl.id : ''}">
        <div class="grid grid-2">
          <div class="field">
            <label for="sl-start">Start Time</label>
            <input id="sl-start" class="input" type="time" value="${sl ? sl.start : '16:00'}" required />
          </div>
          <div class="field">
            <label for="sl-end">End Time</label>
            <input id="sl-end" class="input" type="time" value="${sl ? sl.end : '17:00'}" required />
          </div>
        </div>
        <label class="row text-sm" style="cursor:pointer;">
          <input type="checkbox" id="sl-break" ${sl && sl.isBreak ? 'checked' : ''} /> This slot is a Break / Recess
        </label>
        <div class="field">
          <label for="sl-blabel">Break Label (only if break)</label>
          <input id="sl-blabel" class="input" type="text" value="${S.esc(sl?.breakLabel || 'Tea / Lunch Break')}" placeholder="Lunch Break, Tea Break, Recess..." />
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${sl ? 'Save Slot' : 'Add Slot'}</button>
        </div>
      </form>
    `);
  }

  function showEditCellModal(day, slotId) {
    const slot = window.STORE.getRegularSlots().find((s) => s.id === slotId);
    const entry = (window.STORE.getRegularTimetable()[day] || {})[slotId] || {};
    openModal(`Edit ${day} · ${slot?.label || slotId}`, `
      <form id="tt-cell-form" class="stack" style="gap:12px;" data-day="${day}" data-slot="${slotId}">
        <div class="field">
          <label for="tc-sub">Subject (select Free to clear)</label>
          <select id="tc-sub" class="select">
            <option value="">— Free Period —</option>
            ${window.STORE.getSubjects().map((s) => `<option value="${s.id}" ${entry.subjectId === s.id ? 'selected' : ''}>${S.esc(s.code)} — ${S.esc(s.name)}</option>`).join('')}
          </select>
        </div>
        <div class="grid grid-2">
          <div class="field">
            <label for="tc-type">Session Type</label>
            <select id="tc-type" class="select">
              ${['Lecture', 'Practical', 'Lab', 'Tutorial'].map((tp) => `<option value="${tp}" ${(entry.type || 'Lecture') === tp ? 'selected' : ''}>${tp}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="tc-room">Room / Lab</label>
            <input id="tc-room" class="input" type="text" value="${S.esc(entry.room || '')}" placeholder="e.g. A-204 or Lab B-301" />
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Cell</button>
        </div>
      </form>
    `);
  }

  // Override builder working copy inside modal
  let ovDraft = null;
  function renderOverrideModalBody() {
    const subjects = window.STORE.getSubjects();
    const slotRows = ovDraft.slots.map((sl, idx) => {
      const entry = ovDraft.schedule[sl.id] || {};
      if (sl.isBreak) {
        return `
          <div class="row-between" style="padding:8px 10px;border-radius:9px;background:var(--bg-muted);gap:8px;flex-wrap:wrap;">
            <div class="row" style="gap:6px;">
              <input class="input" style="width:92px;padding:4px 6px;" type="time" value="${sl.start}" data-ov-idx="${idx}" data-ov-field="start" />
              <span>–</span>
              <input class="input" style="width:92px;padding:4px 6px;" type="time" value="${sl.end}" data-ov-idx="${idx}" data-ov-field="end" />
              <span class="badge badge-late">Break</span>
              <input class="input" style="width:150px;padding:4px 8px;" type="text" value="${S.esc(sl.breakLabel || 'Break')}" data-ov-idx="${idx}" data-ov-field="breakLabel" />
            </div>
            <button type="button" class="btn btn-sm btn-danger" data-action="ov-del-slot" data-idx="${idx}">×</button>
          </div>
        `;
      }
      return `
        <div class="row-between" style="padding:8px 10px;border-radius:9px;background:var(--bg-subtle);border:1px solid var(--border);gap:8px;flex-wrap:wrap;">
          <div class="row" style="gap:6px;flex-wrap:wrap;">
            <input class="input" style="width:92px;padding:4px 6px;" type="time" value="${sl.start}" data-ov-idx="${idx}" data-ov-field="start" />
            <span>–</span>
            <input class="input" style="width:92px;padding:4px 6px;" type="time" value="${sl.end}" data-ov-idx="${idx}" data-ov-field="end" />
            <select class="select" style="padding:4px 8px;min-width:125px;" data-ov-idx="${idx}" data-ov-field="subjectId">
              <option value="">Free</option>
              ${subjects.map((s) => `<option value="${s.id}" ${entry.subjectId === s.id ? 'selected' : ''}>${S.esc(s.short)} (${S.esc(s.code)})</option>`).join('')}
            </select>
            <select class="select" style="padding:4px 8px;" data-ov-idx="${idx}" data-ov-field="type">
              ${['Lecture', 'Practical', 'Lab', 'Tutorial'].map((tp) => `<option value="${tp}" ${(entry.type || 'Lecture') === tp ? 'selected' : ''}>${tp}</option>`).join('')}
            </select>
            <input class="input" style="width:88px;padding:4px 6px;" type="text" placeholder="Room" value="${S.esc(entry.room || '')}" data-ov-idx="${idx}" data-ov-field="room" />
          </div>
          <button type="button" class="btn btn-sm btn-danger" data-action="ov-del-slot" data-idx="${idx}">×</button>
        </div>
      `;
    }).join('');

    return `
      <form id="override-form" class="stack" style="gap:12px;">
        <div class="field">
          <label for="ov-label">Special Shift Title</label>
          <input id="ov-label" class="input" type="text" value="${S.esc(ovDraft.label)}" placeholder="e.g. Afternoon Shift (12:30 PM – 6:00 PM)" required />
        </div>
        <div class="grid grid-2">
          <div class="field">
            <label for="ov-from">Effective From Date</label>
            <input id="ov-from" class="input" type="date" value="${ovDraft.fromDate}" required />
          </div>
          <div class="field">
            <label for="ov-to">Effective To Date</label>
            <input id="ov-to" class="input" type="date" value="${ovDraft.toDate}" required />
          </div>
        </div>
        <div class="row-wrap" style="gap:6px;">
          <span class="text-xs text-muted font-semibold">Quick duration:</span>
          <button type="button" class="btn btn-sm" data-action="ov-preset-days" data-days="0">Today Only</button>
          <button type="button" class="btn btn-sm" data-action="ov-preset-days" data-days="6">7 Days</button>
          <button type="button" class="btn btn-sm" data-action="ov-preset-days" data-days="29">1 Month (30 Days)</button>
        </div>
        <div class="grid grid-3" style="align-items:end;">
          <div class="field">
            <label for="ov-start">College Start</label>
            <input id="ov-start" class="input" type="time" value="${ovDraft.collegeStart}" required />
          </div>
          <div class="field">
            <label for="ov-end">College End</label>
            <input id="ov-end" class="input" type="time" value="${ovDraft.collegeEnd}" required />
          </div>
          <button type="button" class="btn btn-soft" data-action="ov-auto-gen">Auto-Generate Slots</button>
        </div>
        <div class="row-between">
          <strong class="text-sm">Manage Lectures, Breaks &amp; Practicals</strong>
          <div class="row">
            <button type="button" class="btn btn-sm" data-action="ov-add-slot" data-break="0">+ Lecture/Practical</button>
            <button type="button" class="btn btn-sm" data-action="ov-add-slot" data-break="1">+ Break</button>
          </div>
        </div>
        <div class="stack" style="gap:8px;max-height:280px;overflow-y:auto;">${slotRows}</div>
        <div class="modal-footer">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('check-circle', 'icon-sm')} Save &amp; Publish Timing</button>
        </div>
      </form>
    `;
  }

  function showOverrideModal({ id = null, preset = 'month' } = {}) {
    if (id) {
      const existing = (window.STORE.getState().timetableOverrides || []).find((o) => o.id === id);
      if (existing) ovDraft = JSON.parse(JSON.stringify(existing));
    }
    if (!id || !ovDraft) {
      const endD = preset === 'today' ? todayStr : D.fmtDate(D.addDays(today, preset === 'week' ? 6 : 29));
      const genSlots = window.STORE.buildGeneratedSlots({ start: '12:30', end: '18:00', lectureMinutes: 60, breakMinutes: 30, breakLabel: 'Lunch / Tea Break', includePractical: true, practicalMinutes: 90 });
      const sched = {};
      const subs = window.STORE.getSubjects();
      let si = 0;
      genSlots.forEach((sl) => {
        if (sl.isBreak) return;
        const isPrac = sl.id.startsWith('PRAC_');
        const sub = isPrac ? (subs.find((x) => x.id === 'CS506') || subs[0]) : subs[si++ % subs.length];
        sched[sl.id] = { subjectId: sub.id, type: isPrac ? 'Practical' : 'Lecture', room: sub.room };
      });
      ovDraft = {
        id: null,
        label: preset === 'today' ? 'Today Afternoon Shift (12:30 – 6:00 PM)' : 'Afternoon Shift — 1 Month (12:30 – 6:00 PM)',
        fromDate: todayStr,
        toDate: endD,
        collegeStart: '12:30',
        collegeEnd: '18:00',
        slots: genSlots,
        schedule: sched
      };
    }
    openModal(ovDraft.id ? 'Edit Special Timing Override' : 'Create Special College Timing', renderOverrideModalBody(), { wide: true });
  }

  // Click Delegation
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) {
      if (e.target === modalRoot) closeModal();
      return;
    }
    const action = el.dataset.action;
    const prefs = window.STORE.getPrefs();

    switch (action) {
      case 'auth-nav':
        e.preventDefault();
        ui.authView = el.dataset.view;
        ui.authError = '';
        ui.regErrors = {};
        ui.regValues = {};
        ui.regSuccess = '';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'fill-role-cred': {
        const target = el.dataset.target;
        const map = {
          hod: ['hod-id', 'hod-pwd'],
          teacher: ['tr-id', 'tr-pwd'],
          parent: ['pr-id', 'pr-pwd'],
          student: ['st-login-id', 'st-login-pwd']
        };
        const pair = map[target];
        if (pair) {
          const idEl = document.getElementById(pair[0]);
          const pwdEl = document.getElementById(pair[1]);
          if (idEl && pwdEl) {
            idEl.value = el.dataset.id;
            pwdEl.value = el.dataset.pwd;
            pwdEl.focus();
          }
        }
        break;
      }
      case 'open-verify-student':
        showVerifyStudentModal(el.dataset.id);
        break;
      case 'approve-student-reg': {
        const res = window.STORE.approveStudentRegistration(el.dataset.id);
        closeModal();
        if (res.ok) {
          ui.rollcall = buildDefaultRollcall(ui.rollcall.date, ui.rollcall.slotId);
          toast(`Verified & approved ${res.student.name} (${res.student.rollNo})! They can now sign in.`, 'success');
        }
        break;
      }
      case 'reject-student-reg': {
        const reason = (document.getElementById('vs-reject-reason')?.value || '').trim();
        if (reason.length < 4) {
          toast('Please enter a brief rejection reason for the applicant.', 'warning');
          document.getElementById('vs-reject-reason')?.focus();
          return;
        }
        window.STORE.rejectStudentRegistration(el.dataset.id, reason);
        closeModal();
        toast('Student registration rejected.', 'warning');
        break;
      }
      case 'open-verify-teacher':
        showVerifyTeacherModal(el.dataset.id);
        break;
      case 'approve-teacher-reg': {
        const res = window.STORE.approveTeacherRegistration(el.dataset.id);
        closeModal();
        if (res.ok) {
          toast(`Verified & approved ${res.teacher.name}! They can now sign in.`, 'success');
        }
        break;
      }
      case 'reject-teacher-reg': {
        const reason = (document.getElementById('vt-reject-reason')?.value || '').trim();
        if (reason.length < 4) {
          toast('Please enter a brief rejection reason for the applicant.', 'warning');
          document.getElementById('vt-reject-reason')?.focus();
          return;
        }
        window.STORE.rejectTeacherRegistration(el.dataset.id, reason);
        closeModal();
        toast('Teacher registration rejected.', 'warning');
        break;
      }
      case 'switch-role': {
        const nextRole = el.dataset.role;
        // STRICT: Only HOD can use the admin quick view switcher!
        if (prefs.role !== 'hod') break;
        ui.page = 'dashboard';
        ui.reportTab = null;
        ui.sidebarOpen = false;
        const patch = { role: nextRole, studentAuthed: false };
        if (nextRole === 'hod') patch.hodAuthed = true;
        if (nextRole === 'teacher') patch.teacherAuthed = true;
        if (nextRole === 'parent') patch.parentAuthed = true;
        window.STORE.setPrefs(patch);
        const label = nextRole === 'hod' ? 'HOD Console' : `${nextRole[0].toUpperCase() + nextRole.slice(1)} Portal`;
        toast(`Switched to ${label}`, 'success');
        break;
      }
      case 'hod-add-slot':
        showSlotModal(null);
        break;
      case 'hod-edit-slot':
        showSlotModal(el.dataset.slot);
        break;
      case 'hod-delete-slot':
        if (confirm('Delete this time slot and its weekly timetable cells?')) {
          window.STORE.deleteTimeSlot(el.dataset.slot);
          toast('Time slot deleted.', 'warning');
        }
        break;
      case 'hod-edit-cell':
        showEditCellModal(el.dataset.day, el.dataset.slot);
        break;
      case 'open-override-modal':
        showOverrideModal({ id: el.dataset.id || null, preset: el.dataset.preset || 'month' });
        break;
      case 'hod-delete-override':
        if (confirm('Remove this special timing override and revert to regular hours?')) {
          window.STORE.deleteTimetableOverride(el.dataset.id);
          ui.rollcall = buildDefaultRollcall(ui.rollcall.date);
          toast('Special timing removed — reverted to regular schedule.', 'warning');
        }
        break;
      case 'ov-preset-days': {
        if (!ovDraft) break;
        ovDraft.fromDate = document.getElementById('ov-from')?.value || todayStr;
        const days = Number(el.dataset.days) || 0;
        const baseD = new Date(ovDraft.fromDate + 'T00:00:00');
        ovDraft.toDate = D.fmtDate(D.addDays(baseD, days));
        openModal(ovDraft.id ? 'Edit Special Timing Override' : 'Create Special College Timing', renderOverrideModalBody(), { wide: true });
        break;
      }
      case 'ov-auto-gen': {
        if (!ovDraft) break;
        ovDraft.label = document.getElementById('ov-label')?.value || ovDraft.label;
        ovDraft.fromDate = document.getElementById('ov-from')?.value || ovDraft.fromDate;
        ovDraft.toDate = document.getElementById('ov-to')?.value || ovDraft.toDate;
        ovDraft.collegeStart = document.getElementById('ov-start')?.value || '12:30';
        ovDraft.collegeEnd = document.getElementById('ov-end')?.value || '18:00';
        const gen = window.STORE.buildGeneratedSlots({ start: ovDraft.collegeStart, end: ovDraft.collegeEnd, lectureMinutes: 60, breakMinutes: 30, includePractical: true, practicalMinutes: 90 });
        const sched = {};
        const subs = window.STORE.getSubjects();
        let si = 0;
        gen.forEach((sl) => {
          if (sl.isBreak) return;
          const isPrac = sl.id.startsWith('PRAC_');
          const sub = isPrac ? (subs.find((x) => x.id === 'CS506') || subs[0]) : subs[si++ % subs.length];
          sched[sl.id] = { subjectId: sub.id, type: isPrac ? 'Practical' : 'Lecture', room: sub.room };
        });
        ovDraft.slots = gen;
        ovDraft.schedule = sched;
        openModal(ovDraft.id ? 'Edit Special Timing Override' : 'Create Special College Timing', renderOverrideModalBody(), { wide: true });
        toast('Generated slots for ' + window.STORE.format12h(ovDraft.collegeStart) + ' – ' + window.STORE.format12h(ovDraft.collegeEnd), 'success');
        break;
      }
      case 'ov-add-slot': {
        if (!ovDraft) break;
        const isBreak = el.dataset.break === '1';
        const last = ovDraft.slots[ovDraft.slots.length - 1];
        const st = last ? last.end : ovDraft.collegeStart;
        const id = `${isBreak ? 'BRK' : 'SL'}_${Date.now().toString().slice(-3)}`;
        ovDraft.slots.push({ id, start: st, end: ovDraft.collegeEnd || st, label: `${st} – ${ovDraft.collegeEnd}`, isBreak, breakLabel: isBreak ? 'Short Break' : '' });
        if (!isBreak) {
          const sub = window.STORE.getSubjects()[0];
          ovDraft.schedule[id] = { subjectId: sub.id, type: 'Lecture', room: sub.room };
        }
        openModal(ovDraft.id ? 'Edit Special Timing Override' : 'Create Special College Timing', renderOverrideModalBody(), { wide: true });
        break;
      }
      case 'ov-del-slot': {
        if (!ovDraft) break;
        const idx = Number(el.dataset.idx);
        const removed = ovDraft.slots.splice(idx, 1)[0];
        if (removed) delete ovDraft.schedule[removed.id];
        openModal(ovDraft.id ? 'Edit Special Timing Override' : 'Create Special College Timing', renderOverrideModalBody(), { wide: true });
        break;
      }
      case 'logout':
        ui.page = 'dashboard';
        ui.reportTab = null;
        ui.authView = 'roles';
        ui.authError = '';
        ui.regErrors = {};
        ui.regValues = {};
        ui.regSuccess = '';
        window.STORE.setPrefs({ role: null, studentAuthed: false, teacherAuthed: false, parentAuthed: false, hodAuthed: false });
        toast('Signed out successfully.', 'success');
        break;
      case 'open-add-teacher-modal':
        showAddTeacherModal();
        break;
      case 'open-change-pwd-modal':
        showChangeOwnPwdModal();
        break;
      case 'hod-reset-student-pwd':
        showResetStudentPwdModal(el.dataset.student);
        break;
      case 'hod-make-ct': {
<<<<<<< HEAD
        showAssignClassTeacherModal(el.dataset.teacher);
        break;
      }
      case 'open-add-class-modal':
        showAddClassModal();
        break;
      case 'hod-delete-class': {
        if (confirm('Remove this class from the Class Teacher assignment list?')) {
          if (window.STORE.deleteClass(el.dataset.class)) {
            toast('Class removed.', 'warning');
          } else {
            toast('Cannot remove primary class SY B.Sc. CS.', 'danger');
          }
=======
        const t = window.STORE.getTeacher(el.dataset.teacher);
        if (window.STORE.assignClassTeacher(el.dataset.teacher)) {
          toast(`Assigned ${t.name} as Class Teacher for Div A!`, 'success');
>>>>>>> origin/main
        }
        break;
      }
      case 'hod-toggle-teacher': {
        const ok = window.STORE.toggleTeacherStatus(el.dataset.teacher);
        if (ok) {
          const t = window.STORE.getTeacher(el.dataset.teacher);
          toast(`${t.name} is now ${t.status}.`, t.status === 'Active' ? 'success' : 'warning');
        } else {
          toast('Cannot deactivate the currently assigned Class Teacher.', 'danger');
        }
        break;
      }
      case 'preview-as-teacher':
        ui.page = 'dashboard';
        ui.reportTab = null;
        window.STORE.setPrefs({ role: 'teacher', teacherId: el.dataset.teacher, teacherAuthed: true });
        toast(`Viewing ${window.STORE.getTeacher(el.dataset.teacher).name}'s portal`, 'success');
        break;
      case 'export-class-progress-csv': {
        const progress = window.STORE.getClassProgressReport();
        const headers = ['Roll No', 'Student', 'Parent'].concat(D.SUBJECTS.map((s) => `${s.short} (/100)`)).concat(['Overall %', 'SGPA', 'Presenty %']);
        const rows = progress.map(({ student, attendance, marks }) =>
          [student.rollNo, student.name, student.parentName].concat(marks.rows.map((r) => r.total)).concat([`${marks.pct}%`, marks.sgpa, `${attendance.pct}%`])
        );
        S.exportCSV('div_a_all_subject_progress_report.csv', headers, rows);
        toast('Exported all-subject progress report CSV!', 'success');
        break;
      }
      case 'nav':
        ui.page = el.dataset.page;
        ui.sidebarOpen = false;
        render();
<<<<<<< HEAD
        if (ui.page === 'smart') { loadSmartMeta(); loadSmartUploads(); }
        if (ui.page === 'daily-reports') { loadHodDailyReport(); }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'smart-tab':
        if (el.disabled) break;
        ui.smart.tab = el.dataset.tab;
        render();
        if (el.dataset.tab === 'history') loadSmartUploads();
        break;
      case 'smart-pick-file':
        if (e.target && e.target.id === 'smart-file-input') break;
        document.getElementById('smart-file-input')?.click();
        break;
      case 'smart-clear-file':
        ui.smart.selectedFile = null;
        render();
        break;
      case 'smart-process-upload':
        runSmartUploadAndOCR();
        break;
      case 'smart-row-status': {
        const idx = Number(el.dataset.idx);
        const r = ui.smart.verifyRows[idx];
        if (r) {
          r.status = el.dataset.status;
          r.needsReview = !r.studentId;
          render();
        }
        break;
      }
      case 'smart-remove-row':
        ui.smart.verifyRows.splice(Number(el.dataset.idx), 1);
        render();
        break;
      case 'smart-add-missing': {
        const sid = el.dataset.student;
        const st = window.STORE.getStudent(sid);
        if (st) {
          ui.smart.verifyRows.push({
            rowIndex: ui.smart.verifyRows.length + 1,
            extractedName: st.name,
            extractedRollNo: st.rollNo,
            extractedMark: 'Manual',
            extractedStatus: null,
            status: 'P',
            studentId: st.id,
            matchedName: st.name,
            matchedRollNo: st.rollNo,
            matchStatus: 'manual',
            confidence: 100,
            needsReview: false,
            note: 'Added manually by teacher'
          });
          ui.smart.missingStudents = ui.smart.missingStudents.filter((m) => m.id !== sid);
          render();
        }
        break;
      }
      case 'smart-add-all-missing': {
        (ui.smart.missingStudents || []).forEach((ms) => {
          ui.smart.verifyRows.push({
            rowIndex: ui.smart.verifyRows.length + 1,
            extractedName: ms.name,
            extractedRollNo: ms.rollNo,
            extractedMark: 'Manual',
            extractedStatus: null,
            status: 'P',
            studentId: ms.id,
            matchedName: ms.name,
            matchedRollNo: ms.rollNo,
            matchStatus: 'manual',
            confidence: 100,
            needsReview: false,
            note: 'Added manually as Present'
          });
        });
        ui.smart.missingStudents = [];
        render();
        break;
      }
      case 'smart-confirm-save':
        confirmSmartAttendanceSave();
        break;
      case 'smart-refresh-uploads':
        loadSmartUploads();
        break;
      case 'smart-view-session-report': {
        fetch(`/api/reports/daily-absent?sessionId=${encodeURIComponent(el.dataset.session)}`, { headers: smartAuthHeaders() })
          .then((r) => r.json())
          .then((rep) => {
            if (rep.ok) {
              ui.smart.lastReport = rep;
              ui.smart.tab = 'report';
              render();
            }
          }).catch(() => toast('Failed to load absent report.', 'danger'));
        break;
      }
      case 'smart-export': {
        const fmt = el.dataset.format || 'pdf';
        const prefsNow = window.STORE.getPrefs();
        const uid = prefsNow.role === 'hod' ? 'HOD1' : prefsNow.teacherId;
        const url = `/api/reports/daily-absent/export?format=${encodeURIComponent(fmt)}&${el.dataset.query || ''}&authRole=${encodeURIComponent(prefsNow.role || '')}&authUserId=${encodeURIComponent(uid || '')}`;
        const a = document.createElement('a');
        a.href = url;
        a.download = '';
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast(`Downloading Daily Absent Report (${fmt.toUpperCase()})...`, 'success');
        break;
      }
      case 'hod-load-daily-report':
        loadHodDailyReport(null);
        break;
      case 'hod-clear-report-date':
        ui.hodReports.date = '';
        loadHodDailyReport(null);
        break;
      case 'hod-pick-session-report':
        loadHodDailyReport(el.dataset.session);
        break;
=======
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
>>>>>>> origin/main
      case 'open-reports-tab':
        ui.page = 'reports';
        ui.reportTab = el.dataset.tab;
        ui.sidebarOpen = false;
        render();
        break;
      case 'set-report-tab':
        ui.reportTab = el.dataset.tab;
        render();
        break;
      case 'filter-subject-go':
        ui.subjectFilter = el.dataset.subject;
        ui.page = 'presenty';
        render();
        break;
      case 'open-sidebar':
        ui.sidebarOpen = true;
        render();
        break;
      case 'close-sidebar':
        ui.sidebarOpen = false;
        render();
        break;
      case 'toggle-theme':
        window.STORE.setPrefs({ theme: prefs.theme === 'dark' ? 'light' : 'dark' });
        break;
      case 'close-modal':
        closeModal();
        break;
      case 'open-leave-modal':
        showLeaveModal();
        break;
      case 'open-remark-modal':
        showRemarkModal(el.dataset.student, el.dataset.type || 'Note');
        break;
      case 'open-notice-modal':
        showNoticeModal();
        break;
      case 'preview-as-parent':
        ui.page = 'dashboard';
        ui.reportTab = null;
        window.STORE.setPrefs({ role: 'parent', studentId: el.dataset.student, parentAuthed: true });
        toast(`Viewing Parent Portal for ${window.STORE.getStudent(el.dataset.student).name}`, 'success');
        break;
      case 'print-report':
        window.print();
        break;
      case 'cal-prev':
        ui.calMonth--;
        if (ui.calMonth < 0) { ui.calMonth = 11; ui.calYear--; }
        render();
        break;
      case 'cal-next':
        ui.calMonth++;
        if (ui.calMonth > 11) { ui.calMonth = 0; ui.calYear++; }
        render();
        break;
      case 'select-cal-date':
        ui.selectedCalDate = el.dataset.date;
        render();
        break;
      case 'set-tt-mode':
        ui.ttMode = el.dataset.mode;
        render();
        break;
      case 'set-tt-day':
        ui.ttDay = el.dataset.day;
        render();
        break;
      case 'set-tt-mine':
        ui.ttOnlyMine = el.dataset.mine === '1';
        render();
        break;
      case 'open-rollcall':
        ui.rollcall = buildDefaultRollcall(el.dataset.date, el.dataset.slot);
        ui.page = 'mark';
        render();
        break;
      case 'rc-set-status':
        ui.rollcall.records[el.dataset.student] = el.dataset.status;
        render();
        break;
      case 'rc-mark-all': {
        const stCode = el.dataset.status;
        window.STORE.getStudents().forEach((st) => { ui.rollcall.records[st.id] = stCode; });
        render();
        toast(`Marked all students as ${S.statusMeta(stCode).label}`, 'success');
        break;
      }
      case 'rc-save': {
        const rc = ui.rollcall;
        const sub = window.STORE.getSubject(rc.subjectId);
        window.STORE.saveSession({
          date: rc.date,
          slotId: rc.slotId,
          subjectId: rc.subjectId,
          teacherId: prefs.teacherId || sub.teacherId,
          type: 'Lecture',
          room: sub.room,
          records: rc.records,
          notes: rc.notes
        });
        toast(`Saved ${sub.short} attendance for ${S.formatDisplayDate(rc.date)} — Student & Parent views updated!`, 'success');
        break;
      }
      case 'review-leave': {
        const status = el.dataset.status;
        const note = status === 'Approved' ? 'Approved by Class Advisor.' : 'Please meet advisor to discuss.';
        window.STORE.reviewLeaveRequest(el.dataset.id, status, note);
        toast(`Leave request ${status.toLowerCase()}.`, status === 'Approved' ? 'success' : 'warning');
        break;
      }
      case 'reset-demo': {
        if (confirm('Reset all attendance edits, leave requests, remarks, timetable overrides, and notices back to initial demo data?')) {
          if (typeof fetch === 'function' && /^https?:$/.test(window.location.protocol)) {
            fetch('/api/reset', { method: 'POST' }).catch(() => {}).finally(() => {
              window.STORE.resetDemoData();
              ui.rollcall = buildDefaultRollcall();
              toast('SQLite database & demo data restored to defaults.', 'success');
            });
          } else {
            window.STORE.resetDemoData();
            ui.rollcall = buildDefaultRollcall();
            toast('Demo data restored to defaults.', 'success');
          }
        }
        break;
      }
      case 'export-student-csv': {
        const st = window.STORE.getStudent(prefs.studentId);
        const rows = window.STORE.getState().sessions
          .filter((s) => (ui.subjectFilter === 'ALL' || s.subjectId === ui.subjectFilter) && s.records[st.id])
          .sort((a, b) => (b.date + b.slotId).localeCompare(a.date + a.slotId))
          .map((s) => [s.date, s.dayName, window.STORE.getSlot(s.slotId)?.label || s.slotId, window.STORE.getSubject(s.subjectId).name, S.statusMeta(s.records[st.id]).label, s.notes?.[st.id] || '']);
        S.exportCSV(`${st.rollNo}_attendance_log.csv`, ['Date', 'Day', 'Slot', 'Subject', 'Status', 'Notes'], rows);
        toast('Exported CSV attendance log!', 'success');
        break;
      }
      case 'export-student-summary-csv': {
        const st = window.STORE.getStudent(prefs.studentId);
        const rows = window.STORE.getStudentSubjectBreakdown(st.id).map(({ subject, stats }) =>
          [subject.code, subject.name, stats.total, stats.present, stats.late, stats.excused, stats.absent, `${stats.pct}%`]
        );
        S.exportCSV(`${st.rollNo}_presenty_summary.csv`, ['Code', 'Subject', 'Total', 'Present', 'Late', 'Excused', 'Absent', 'Presenty %'], rows);
        toast('Downloaded presenty summary CSV!', 'success');
        break;
      }
      case 'export-class-register-csv': {
        const headers = ['Roll No', 'Student'].concat(D.SUBJECTS.map((s) => `${s.short} %`)).concat(['Aggregate %']);
        const rows = window.STORE.getStudents().map((st) => {
          const ov = window.STORE.computeAttendanceStats(st.id).pct;
          return [st.rollNo, st.name].concat(D.SUBJECTS.map((sub) => `${window.STORE.computeAttendanceStats(st.id, sub.id).pct}%`)).concat([`${ov}%`]);
        });
        S.exportCSV('div_a_attendance_register.csv', headers, rows);
        toast('Exported Class Attendance Register CSV!', 'success');
        break;
      }
      case 'export-defaulters-csv': {
        const defs = window.STORE.getClassOverview().defaulters;
        const rows = defs.map(({ student, stats }) => [student.rollNo, student.name, `${stats.attended}/${stats.total}`, `${stats.pct}%`, stats.needed, student.parentName, student.parentPhone]);
        S.exportCSV('div_a_defaulters_list.csv', ['Roll No', 'Student', 'Attended/Total', 'Presenty %', 'Classes Needed', 'Parent', 'Phone'], rows);
        toast('Exported Defaulters List CSV!', 'success');
        break;
      }
    }
  });

  // Change Delegation (selects, date pickers, inline marks, verification checklist, override editor)
  document.addEventListener('change', (e) => {
    const el = e.target;
<<<<<<< HEAD
    if (el.id === 'smart-file-input' && el.files && el.files[0]) {
      handleSmartFileSelect(el.files[0]);
      return;
    }
    if (el.dataset && el.dataset.action === 'smart-field') {
      ui.smart[el.dataset.field] = el.value;
      render();
      return;
    }
    if (el.dataset && el.dataset.action === 'smart-row-student') {
      const idx = Number(el.dataset.idx);
      const r = ui.smart.verifyRows[idx];
      if (r) {
        const st = window.STORE.getStudent(el.value);
        r.studentId = st ? st.id : null;
        r.matchedName = st ? st.name : null;
        r.matchedRollNo = st ? st.rollNo : null;
        r.matchStatus = st ? 'manual' : 'unmatched';
        r.needsReview = !st || r.status === 'UNCERTAIN';
        if (st && r.confidence < 75) r.confidence = 95;
        render();
      }
      return;
    }
    if (el.dataset && el.dataset.action === 'smart-toggle-overwrite') {
      ui.smart.overwrite = !!el.checked;
      render();
      return;
    }
    if (el.dataset && el.dataset.action === 'hod-rf') {
      ui.hodReports[el.dataset.field] = el.value;
      ui.hodReports.selectedSessionId = null;
      return;
    }
=======
>>>>>>> origin/main
    if (el.dataset && el.dataset.ovIdx !== undefined && ovDraft) {
      const idx = Number(el.dataset.ovIdx);
      const field = el.dataset.ovField;
      const sl = ovDraft.slots[idx];
      if (!sl) return;
      if (field === 'start' || field === 'end') {
        sl[field] = el.value;
        sl.label = `${sl.start} – ${sl.end}`;
      } else if (field === 'breakLabel') {
        sl.breakLabel = el.value;
      } else {
        if (!ovDraft.schedule[sl.id]) ovDraft.schedule[sl.id] = { subjectId: '', type: 'Lecture', room: '' };
        ovDraft.schedule[sl.id][field] = el.value;
        if (field === 'subjectId' && el.value) {
          const sub = window.STORE.getSubject(el.value);
          if (sub && !ovDraft.schedule[sl.id].room) ovDraft.schedule[sl.id].room = sub.room;
        }
      }
      return;
    }
    if (el.classList && el.classList.contains('verify-chk')) {
      const grp = el.dataset.group;
      const all = Array.from(document.querySelectorAll(`.verify-chk[data-group="${grp}"]`));
      const btn = document.getElementById(grp === 'student' ? 'approve-student-btn' : 'approve-teacher-btn');
      if (btn) btn.disabled = !all.every((c) => c.checked);
      return;
    }
    const action = el.dataset.action;
    if (!action) return;

    switch (action) {
      case 'switch-student':
        // STRICT: only non-student/non-parent roles could call this
        if (window.STORE.getPrefs().role !== 'hod') break;
        window.STORE.setPrefs({ studentId: el.value });
        break;
      case 'switch-teacher':
        // STRICT: teachers cannot switch to another teacher account directly
        if (window.STORE.getPrefs().role !== 'hod') break;
        ui.reportTab = null;
        window.STORE.setPrefs({ teacherId: el.value });
        break;
      case 'hod-assign-ct': {
<<<<<<< HEAD
        const clsId = el.dataset.class || 'SY-BSC-CS';
        const clsObj = window.STORE.getClasses().find((c) => c.id === clsId);
        if (!el.value) {
          const map = window.STORE.getClassTeachersMap();
          delete map[clsId];
          toast(`Unassigned Class Teacher for ${clsObj ? clsObj.shortName : clsId}.`, 'warning');
          render();
          break;
        }
        const t = window.STORE.getTeacher(el.value);
        if (window.STORE.assignClassTeacher(el.value, clsId)) {
          toast(`Assigned ${t.name} as Class Teacher for ${clsObj ? clsObj.shortName : clsId}!`, 'success');
=======
        const t = window.STORE.getTeacher(el.value);
        if (window.STORE.assignClassTeacher(el.value)) {
          toast(`Assigned ${t.name} as Class Teacher for Div A!`, 'success');
>>>>>>> origin/main
        }
        break;
      }
      case 'hod-reassign-subject': {
        const sub = window.STORE.getSubject(el.dataset.subject);
        const t = window.STORE.getTeacher(el.value);
        window.STORE.reassignSubjectTeacher(el.dataset.subject, el.value);
        toast(`Reassigned ${sub.short} to ${t.name}`, 'success');
        break;
      }
      case 'set-subject-filter':
        ui.subjectFilter = el.value;
        render();
        break;
      case 'set-status-filter':
        ui.statusFilter = el.value;
        render();
        break;
      case 'rc-change-date':
        ui.rollcall = buildDefaultRollcall(el.value, ui.rollcall.slotId);
        render();
        break;
      case 'rc-change-slot':
        ui.rollcall = buildDefaultRollcall(ui.rollcall.date, el.value);
        render();
        break;
      case 'rc-change-subject':
        ui.rollcall.subjectId = el.value;
        render();
        break;
      case 'set-marks-subject':
        ui.marksSubject = el.value;
        render();
        break;
      case 'edit-mark':
        window.STORE.updateMark(el.dataset.student, el.dataset.subject, el.dataset.field, el.value);
        toast('Internal mark saved.', 'success');
        break;
    }
  });

  // Input Delegation (smooth sliders, notes, search)
  document.addEventListener('input', (e) => {
    const el = e.target;
    const action = el.dataset.action;
    if (!action) return;

<<<<<<< HEAD
    if (action === 'smart-correction-reason') {
      ui.smart.correctionReason = el.value;
    } else if (action === 'calc-attend') {
=======
    if (action === 'calc-attend') {
>>>>>>> origin/main
      ui.calcAttend = Number(el.value);
      render();
      const restored = document.querySelector('[data-action="calc-attend"]');
      if (restored) restored.focus();
    } else if (action === 'calc-miss') {
      ui.calcMiss = Number(el.value);
      render();
      const restored = document.querySelector('[data-action="calc-miss"]');
      if (restored) restored.focus();
    } else if (action === 'rc-set-note') {
      ui.rollcall.notes[el.dataset.student] = el.value;
    } else if (action === 'rc-search') {
      ui.rollcall.search = el.value;
      const pos = el.selectionStart;
      render();
      const inp = document.querySelector('[data-action="rc-search"]');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    } else if (action === 'search-students') {
      ui.studentSearch = el.value;
      const pos = el.selectionStart;
      render();
      const inp = document.querySelector('[data-action="search-students"]');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    }
  });

  // Form Submissions
  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (form.id === 'hod-login-form') {
      e.preventDefault();
      const res = window.STORE.authenticateHod(document.getElementById('hod-id').value, document.getElementById('hod-pwd').value);
      if (!res.ok) {
        ui.authError = res.error;
        render();
        toast(res.error, 'danger');
        return;
      }
      ui.authError = '';
      ui.page = 'dashboard';
      ui.reportTab = null;
      window.STORE.setPrefs({ role: 'hod', hodAuthed: true, studentAuthed: false });
      toast(`Welcome, ${res.hod.name}!`, 'success');
    } else if (form.id === 'teacher-login-form') {
      e.preventDefault();
      const res = window.STORE.authenticateTeacher(document.getElementById('tr-id').value, document.getElementById('tr-pwd').value);
      if (!res.ok) {
        ui.authError = res.error;
        render();
        toast(res.error, 'danger');
        return;
      }
      ui.authError = '';
      ui.page = 'dashboard';
      ui.reportTab = null;
      window.STORE.setPrefs({ role: 'teacher', teacherId: res.teacher.id, teacherAuthed: true, studentAuthed: false });
      toast(`Welcome, ${res.teacher.name}!`, 'success');
    } else if (form.id === 'parent-login-form') {
      e.preventDefault();
      const res = window.STORE.authenticateParent(document.getElementById('pr-id').value, document.getElementById('pr-pwd').value);
      if (!res.ok) {
        ui.authError = res.error;
        render();
        toast(res.error, 'danger');
        return;
      }
      ui.authError = '';
      ui.page = 'dashboard';
      ui.reportTab = null;
      window.STORE.setPrefs({ role: 'parent', studentId: res.student.id, parentAuthed: true, studentAuthed: false });
      toast(`Welcome, ${res.student.parentName} (Parent of ${res.student.name})!`, 'success');
    } else if (form.id === 'student-login-form') {
      e.preventDefault();
      const res = window.STORE.authenticateStudent(document.getElementById('st-login-id').value, document.getElementById('st-login-pwd').value);
      if (!res.ok) {
        ui.authError = res.error;
        render();
        toast(res.error, 'danger');
        return;
      }
      ui.authError = '';
      ui.page = 'dashboard';
      ui.reportTab = null;
      ui.subjectFilter = 'ALL';
      ui.statusFilter = 'ALL';
      window.STORE.setPrefs({ role: 'student', studentId: res.student.id, studentAuthed: true, teacherAuthed: false, parentAuthed: false, hodAuthed: false });
      toast(`Welcome, ${res.student.name} (${res.student.rollNo})!`, 'success');
    } else if (form.id === 'register-student-form') {
      e.preventDefault();
      const payload = {
        name: document.getElementById('rs-name').value,
        rollNo: document.getElementById('rs-roll').value,
        email: document.getElementById('rs-email').value,
        phone: document.getElementById('rs-phone').value,
        dob: document.getElementById('rs-dob').value,
        gender: document.getElementById('rs-gender').value,
        parentName: document.getElementById('rs-pname').value,
        parentRelation: document.getElementById('rs-prel').value,
        parentPhone: document.getElementById('rs-pphone').value,
        parentEmail: document.getElementById('rs-pemail').value,
        address: document.getElementById('rs-addr').value,
        password: document.getElementById('rs-pwd').value,
        confirmPassword: document.getElementById('rs-cpwd').value,
        declaration: document.getElementById('rs-decl').checked
      };
      ui.regValues = { ...payload };
      const res = window.STORE.registerStudent(payload);
      if (!res.ok) {
        ui.regErrors = res.errors;
        render();
        toast('Please correct the highlighted fields with valid, real information.', 'danger');
        return;
      }
      ui.regErrors = {};
      ui.regValues = {};
      ui.regSuccess = `Application submitted for ${res.record.name} (${res.record.rollNo}). Class Teacher ${window.STORE.getClassTeacher().name} will verify your details before activating login access.`;
      render();
      toast('Student registration submitted for Class Teacher verification!', 'success');
    } else if (form.id === 'register-teacher-form') {
      e.preventDefault();
      const payload = {
        name: document.getElementById('rt-name').value,
        employeeCode: document.getElementById('rt-code').value,
        designation: document.getElementById('rt-desig').value,
        department: document.getElementById('rt-dept').value,
        qualification: document.getElementById('rt-qual').value,
        experience: document.getElementById('rt-exp').value,
        email: document.getElementById('rt-email').value,
        phone: document.getElementById('rt-phone').value,
        office: document.getElementById('rt-office').value,
        preferredSubjects: document.getElementById('rt-subj').value,
        password: document.getElementById('rt-pwd').value,
        confirmPassword: document.getElementById('rt-cpwd').value,
        declaration: document.getElementById('rt-decl').checked
      };
      ui.regValues = { ...payload };
      const res = window.STORE.registerTeacher(payload);
      if (!res.ok) {
        ui.regErrors = res.errors;
        render();
        toast('Please correct the highlighted fields with valid faculty credentials.', 'danger');
        return;
      }
      ui.regErrors = {};
      ui.regValues = {};
      ui.regSuccess = `Application submitted for ${res.record.name} (${res.record.employeeCode}). HOD will verify your credentials before activating faculty login.`;
      render();
      toast('Teacher registration submitted for HOD verification!', 'success');
<<<<<<< HEAD
    } else if (form.id === 'add-class-form') {
      e.preventDefault();
      const res = window.STORE.addClass({
        name: document.getElementById('ac-name').value,
        shortName: document.getElementById('ac-short').value,
        program: document.getElementById('ac-prog').value,
        academicYear: document.getElementById('ac-year').value,
        classTeacherId: document.getElementById('ac-teacher').value || null
      });
      if (!res.ok) {
        toast(res.error, 'danger');
        return;
      }
      closeModal();
      toast(`Added class ${res.cls.name}!`, 'success');
    } else if (form.id === 'assign-ct-form') {
      e.preventDefault();
      const teacherId = form.dataset.teacher;
      const clsId = document.getElementById('act-class').value;
      const clsObj = window.STORE.getClasses().find((c) => c.id === clsId);
      const t = window.STORE.getTeacher(teacherId);
      if (window.STORE.assignClassTeacher(teacherId, clsId)) {
        closeModal();
        toast(`Assigned ${t.name} as Class Teacher for ${clsObj ? clsObj.shortName : clsId}!`, 'success');
      }
=======
>>>>>>> origin/main
    } else if (form.id === 'hod-college-hours-form') {
      e.preventDefault();
      window.STORE.setCollegeHours({
        label: document.getElementById('ch-label').value,
        start: document.getElementById('ch-start').value,
        end: document.getElementById('ch-end').value
      });
      toast('Regular college hours saved to SQLite database!', 'success');
    } else if (form.id === 'slot-form') {
      e.preventDefault();
      const slotId = form.dataset.slot;
      const start = document.getElementById('sl-start').value;
      const end = document.getElementById('sl-end').value;
      const isBreak = document.getElementById('sl-break').checked;
      const breakLabel = document.getElementById('sl-blabel').value;
      if (slotId) {
        window.STORE.updateTimeSlot(slotId, { start, end, isBreak, breakLabel });
        toast('Time slot updated.', 'success');
      } else {
        window.STORE.addTimeSlot({ start, end, isBreak, breakLabel });
        toast('New time slot added!', 'success');
      }
      closeModal();
    } else if (form.id === 'tt-cell-form') {
      e.preventDefault();
      const subId = document.getElementById('tc-sub').value;
      window.STORE.setTimetableCell(form.dataset.day, form.dataset.slot, subId ? {
        subjectId: subId,
        type: document.getElementById('tc-type').value,
        room: document.getElementById('tc-room').value
      } : null);
      closeModal();
      toast('Timetable updated across all portals!', 'success');
    } else if (form.id === 'override-form' && ovDraft) {
      e.preventDefault();
      ovDraft.label = document.getElementById('ov-label').value;
      ovDraft.fromDate = document.getElementById('ov-from').value;
      ovDraft.toDate = document.getElementById('ov-to').value;
      ovDraft.collegeStart = document.getElementById('ov-start').value;
      ovDraft.collegeEnd = document.getElementById('ov-end').value;
      ovDraft.slots.forEach((sl) => { sl.label = `${sl.start} – ${sl.end}`; });
      window.STORE.saveTimetableOverride(ovDraft);
      ui.rollcall = buildDefaultRollcall(ui.rollcall.date);
      closeModal();
      toast('Special college timing published to Student, Teacher & Parent portals!', 'success');
    } else if (form.id === 'add-teacher-form') {
      e.preventDefault();
      const added = window.STORE.addTeacher({
        name: document.getElementById('at-name').value,
        designation: document.getElementById('at-desig').value,
        office: document.getElementById('at-office').value,
        email: document.getElementById('at-email').value,
        phone: document.getElementById('at-phone').value
      });
      closeModal();
      toast(`Added ${added.name} to department faculty!`, 'success');
    } else if (form.id === 'reset-pwd-form') {
      e.preventDefault();
      const newPwd = document.getElementById('rp-new').value;
      window.STORE.changeStudentPassword(form.dataset.student, newPwd);
      closeModal();
      toast(`Password updated for ${window.STORE.getStudent(form.dataset.student).rollNo}.`, 'success');
    } else if (form.id === 'change-pwd-form') {
      e.preventDefault();
      const prefs = window.STORE.getPrefs();
      const curr = document.getElementById('cp-curr').value;
      const next = document.getElementById('cp-new').value;
      const actual = window.STORE.getStudentPassword(prefs.studentId);
      const errSlot = document.getElementById('cp-error');
      if (curr !== actual) {
        if (errSlot) errSlot.innerHTML = `<div class="auth-error">${icon('alert-triangle', 'icon-sm')}<span>Current password is incorrect.</span></div>`;
        return;
      }
      window.STORE.changeStudentPassword(prefs.studentId, next);
      closeModal();
      toast('Your password has been updated!', 'success');
    } else if (form.id === 'leave-form') {
      e.preventDefault();
      const prefs = window.STORE.getPrefs();
      window.STORE.submitLeaveRequest({
        studentId: prefs.studentId,
        fromDate: document.getElementById('lr-from').value,
        toDate: document.getElementById('lr-to').value,
        reason: document.getElementById('lr-reason').value,
        submittedBy: prefs.role === 'parent' ? 'Parent' : 'Student'
      });
      closeModal();
      toast('Leave request submitted to Class Advisor!', 'success');
    } else if (form.id === 'remark-form') {
      e.preventDefault();
      const prefs = window.STORE.getPrefs();
      window.STORE.addRemark({
        studentId: form.dataset.student,
        teacherId: prefs.teacherId,
        type: document.getElementById('rm-type').value,
        text: document.getElementById('rm-text').value
      });
      closeModal();
      toast('Remark posted — visible to Student & Parent!', 'success');
    } else if (form.id === 'notice-form') {
      e.preventDefault();
      const prefs = window.STORE.getPrefs();
      const hod = window.STORE.getState().hod || D.HOD_PROFILE;
      const teacher = window.STORE.getTeacher(prefs.teacherId);
      const authorName = prefs.role === 'hod' ? `${hod.name} (HOD)` : (teacher?.name || 'Faculty');
      window.STORE.addNotice({
        title: document.getElementById('nt-title').value,
        category: document.getElementById('nt-cat').value,
        audience: document.getElementById('nt-aud').value,
        body: document.getElementById('nt-body').value,
        pinned: document.getElementById('nt-pin').checked,
        author: authorName
      });
      closeModal();
      toast('Notice published to all portals!', 'success');
    }
  });

<<<<<<< HEAD
  // Drag & Drop support for Smart Attendance upload zone
  document.addEventListener('dragover', (e) => {
    const dz = e.target.closest && e.target.closest('#smart-dropzone');
    if (!dz) return;
    e.preventDefault();
    dz.classList.add('dragover');
  });
  document.addEventListener('dragleave', (e) => {
    const dz = e.target.closest && e.target.closest('#smart-dropzone');
    if (dz) dz.classList.remove('dragover');
  });
  document.addEventListener('drop', (e) => {
    const dz = e.target.closest && e.target.closest('#smart-dropzone');
    if (!dz) return;
    e.preventDefault();
    dz.classList.remove('dragover');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleSmartFileSelect(e.dataTransfer.files[0]);
    }
  });

=======
>>>>>>> origin/main
  // Escape closes modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalRoot.classList.contains('open')) closeModal();
  });

  // Re-render on store updates
  window.STORE.subscribe(render);

  // Initial render + hydrate from real SQLite database (when served via server.js)
  render();
  if (window.STORE.hydrateFromDb) {
    window.STORE.hydrateFromDb();
  }
})();
