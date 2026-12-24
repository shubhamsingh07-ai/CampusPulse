/* ==========================================================================
   HOD (Head of Department) Portal Views
   1. Overview Dashboard (Dept KPIs, Class Teacher assignment, Faculty snapshot)
   2. Faculty & Subjects (Control all subject teachers, add faculty, reassign subjects)
   3. Class Progress & Accounts (All-subject student progress report, attendance & student passwords)
   4. Notices & Timetable (Department circulars & full weekly timetable)
   ========================================================================== */
(function () {
  const S = window.SHARED;
  const D = window.CAMPUS_DATA;
  const C = window.CHARTS;

  function renderDashboard() {
    const state = window.STORE.getState();
    const hod = state.hod || D.HOD_PROFILE;
    const teachers = window.STORE.getTeachers();
    const activeTeachers = teachers.filter((t) => t.status !== 'Inactive');
    const classTeacher = window.STORE.getClassTeacher();
<<<<<<< HEAD
    const classes = window.STORE.getClasses();
    const ctMap = window.STORE.getClassTeachersMap();
=======
>>>>>>> origin/main
    const overview = window.STORE.getClassOverview();
    const threshold = state.meta.threshold;
    const trend = window.STORE.getWeeklyTrend(null);
    const pendingLeaves = state.leaveRequests.filter((l) => l.status === 'Pending').length;
    const pendingTeachers = (state.pendingTeachers || []).filter((t) => t.status === 'Pending');
    const studentsCount = window.STORE.getStudents().length;

    const subjectBars = overview.subjectAverages.map((sa) => ({
      label: sa.subject.short,
      value: sa.pct,
      color: sa.subject.color
    }));

    const facultyRows = teachers.map((t) => {
      const wl = window.STORE.getTeacherWorkload(t.id);
<<<<<<< HEAD
      const assignedCls = window.STORE.getTeacherAssignedClasses(t.id);
      const isCT = assignedCls.length > 0;
      const ctBadges = assignedCls.map((c) => `<span class="class-teacher-crown">${icon('crown', 'icon-sm')} ${S.esc(c.shortName)}</span>`).join(' ');
=======
      const isCT = t.id === state.classTeacherId;
>>>>>>> origin/main
      const subBadges = wl.assignedSubjects.length
        ? wl.assignedSubjects.map((s) => `<span class="badge badge-neutral">${S.esc(s.short)}</span>`).join(' ')
        : `<span class="text-xs text-muted">Unassigned</span>`;
      return `
        <tr>
          <td>
            <div class="row" style="gap:10px;">
              <div class="avatar avatar-sm" style="background:${t.color};">${S.esc(t.initials)}</div>
              <div>
<<<<<<< HEAD
                <div class="font-semibold">${S.esc(t.name)} ${isCT ? ctBadges : ''}</div>
=======
                <div class="font-semibold">${S.esc(t.name)} ${isCT ? `<span class="class-teacher-crown">${icon('crown', 'icon-sm')} Class Teacher</span>` : ''}</div>
>>>>>>> origin/main
                <div class="text-xs text-muted">${S.esc(t.designation)}</div>
              </div>
            </div>
          </td>
          <td><div class="row-wrap" style="gap:4px;">${subBadges}</div></td>
          <td><strong>${wl.weeklySlots}</strong> lec/wk</td>
          <td>${wl.sessionsLogged} logged</td>
          <td>${wl.assignedSubjects.length ? `<span class="${wl.avgPct >= threshold ? 'cell-heat-good' : 'cell-heat-warn'}">${wl.avgPct}%</span>` : '—'}</td>
          <td><span class="badge ${t.status === 'Inactive' ? 'badge-absent' : 'badge-present'}">${S.esc(t.status || 'Active')}</span></td>
          <td>
            <button class="btn btn-sm btn-soft" data-action="preview-as-teacher" data-teacher="${t.id}">Open View</button>
          </td>
        </tr>
      `;
    }).join('');

    return `
      <div class="stack">
        ${pendingTeachers.length ? `
        <div class="alert alert-warning">
          ${icon('user-plus')}
          <div class="alert-body">
            <div class="alert-title">${pendingTeachers.length} New Teacher Registration(s) Awaiting Your Verification</div>
            Review faculty details, qualifications, and contact info before granting portal access.
          </div>
          <button class="btn btn-sm btn-primary" data-action="nav" data-page="faculty">Verify Now</button>
        </div>` : ''}
        <div class="hero-banner">
          <div class="row" style="gap:16px;">
            <div class="avatar avatar-lg" style="background:${hod.color};">${S.esc(hod.initials)}</div>
            <div>
              <div class="text-xs font-semibold text-accent" style="text-transform:uppercase;letter-spacing:0.05em;">Head of Department Console · ${S.esc(hod.department)}</div>
              <h2 class="mt-1">${S.esc(hod.name)}</h2>
              <div class="text-sm text-secondary mt-1">${S.esc(state.meta.collegeName)} · ${S.esc(state.meta.program)} (${S.esc(state.meta.semester)})</div>
            </div>
          </div>
          <div class="row-wrap">
            <button class="btn" data-action="open-add-teacher-modal">${icon('user-plus', 'icon-sm')} Add Faculty</button>
            <button class="btn btn-primary" data-action="open-notice-modal">${icon('bell', 'icon-sm')} Dept Notice</button>
          </div>
        </div>

        <div class="grid grid-4">
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Subject Teachers</div>
              <div class="kpi-value">${activeTeachers.length}<span class="text-muted" style="font-size:16px;">/${teachers.length}</span></div>
              <div class="kpi-meta">${D.SUBJECTS.length} active subjects</div>
            </div>
            <div class="kpi-icon-box">${icon('users')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Class Students</div>
              <div class="kpi-value">${studentsCount}</div>
              <div class="kpi-meta">${S.esc(state.meta.semester)}</div>
            </div>
            <div class="kpi-icon-box">${icon('graduation-cap')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Dept Avg Presenty</div>
              <div class="kpi-value" style="color:${C.pctColor(overview.avgPct, threshold)};">${overview.avgPct}%</div>
              <div class="kpi-meta">${state.sessions.length} total sessions logged</div>
            </div>
            <div class="kpi-icon-box">${icon('trending-up')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Defaulters (&lt;${threshold}%)</div>
              <div class="kpi-value ${overview.defaulters.length ? 'text-absent' : 'text-present'}">${overview.defaulters.length}</div>
              <div class="kpi-meta">${pendingLeaves} pending leave(s)</div>
            </div>
            <div class="kpi-icon-box">${icon('alert-triangle')}</div>
          </div>
        </div>

        <div class="card" style="border-color:var(--accent-border);background:linear-gradient(125deg, var(--bg-surface), var(--accent-soft));">
<<<<<<< HEAD
          <div class="card-header" style="flex-wrap:wrap;margin-bottom:12px;">
            <div>
              <div class="row" style="gap:8px;">
                <span class="class-teacher-crown">${icon('crown', 'icon-sm')} Assign Class Teachers</span>
                <span class="text-xs text-muted font-semibold">FY / SY / TY &amp; Any Class</span>
              </div>
              <p class="text-sm text-secondary mt-1">
                Assign or change the Class Teacher for <strong>FY B.Sc. CS</strong>, <strong>SY B.Sc. CS</strong>, <strong>TY B.Sc. CS</strong>, or add any custom class (e.g., M.Sc. CS, FY BCA, BBA, B.Com).
              </p>
            </div>
            <button type="button" class="btn btn-sm btn-primary" data-action="open-add-class-modal">${icon('plus', 'icon-sm')} Add Class</button>
          </div>
          <div class="grid grid-3" style="gap:12px;">
            ${classes.map((cls) => {
              const assignedId = ctMap[cls.id] || '';
              const assignedT = assignedId ? window.STORE.getTeacher(assignedId) : null;
              return `
                <div style="padding:13px 14px;border-radius:12px;background:var(--bg-surface);border:1px solid var(--border);">
                  <div class="row-between mb-2">
                    <div>
                      <div class="font-bold text-sm">${S.esc(cls.shortName)}</div>
                      <div class="text-xs text-muted">${S.esc(cls.name)}</div>
                    </div>
                    ${cls.id !== 'SY-BSC-CS' ? `<button type="button" class="btn btn-sm" style="padding:2px 7px;font-size:11px;" data-action="hod-delete-class" data-class="${S.esc(cls.id)}" title="Remove class">×</button>` : `<span class="badge badge-accent" style="font-size:10px;">Primary</span>`}
                  </div>
                  <div class="field">
                    <label style="font-size:11px;">Class Teacher</label>
                    <select class="select" data-action="hod-assign-ct" data-class="${S.esc(cls.id)}" style="padding:6px 8px;font-size:12.5px;">
                      <option value="">— Unassigned —</option>
                      ${activeTeachers.map((t) => `<option value="${t.id}" ${t.id === assignedId ? 'selected' : ''}>${S.esc(t.name)}</option>`).join('')}
                    </select>
                  </div>
                  ${assignedT ? `<div class="row-between mt-2 text-xs text-muted"><span>Assigned</span><button type="button" class="btn btn-sm btn-soft" style="padding:2px 8px;font-size:11px;" data-action="preview-as-teacher" data-teacher="${assignedT.id}">Open View</button></div>` : `<div class="text-xs text-late mt-2">No Class Teacher assigned</div>`}
                </div>
              `;
            }).join('')}
=======
          <div class="row-between" style="flex-wrap:wrap;gap:16px;">
            <div>
              <div class="row" style="gap:8px;">
                <span class="class-teacher-crown">${icon('crown', 'icon-sm')} Assigned Class Teacher</span>
                <span class="text-xs text-muted font-semibold">${S.esc(state.meta.semester)}</span>
              </div>
              <h3 class="mt-2">${S.esc(classTeacher.name)}</h3>
              <p class="text-sm text-secondary mt-1">
                Can view all <strong>${studentsCount} students</strong>, complete <strong>all-subject progress reports</strong>, full attendance register matrix, defaulter alerts, and approve leave applications.
              </p>
            </div>
            <div class="row-wrap">
              <div class="field">
                <label for="hod-ct-select">Assign New Class Teacher</label>
                <div class="row">
                  <select id="hod-ct-select" class="select" data-action="hod-assign-ct">
                    ${activeTeachers.map((t) => `<option value="${t.id}" ${t.id === state.classTeacherId ? 'selected' : ''}>${S.esc(t.name)}</option>`).join('')}
                  </select>
                  <button class="btn btn-sm btn-soft" data-action="preview-as-teacher" data-teacher="${classTeacher.id}">Preview</button>
                </div>
              </div>
            </div>
>>>>>>> origin/main
          </div>
        </div>

        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">All Subject Teachers Control Panel</div>
              <div class="card-subtitle">Monitor teaching workload, attendance logs &amp; assigned subjects</div>
            </div>
            <button class="btn btn-sm btn-primary" data-action="nav" data-page="faculty">${icon('sliders', 'icon-sm')} Manage Assignments</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Faculty Member</th><th>Assigned Subjects</th><th>Workload</th><th>Sessions</th><th>Avg Presenty</th><th>Status</th><th>Inspect</th></tr></thead>
              <tbody>${facultyRows}</tbody>
            </table>
          </div>
        </div>

        <div class="grid grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Subject-wise Department Presenty</div>
                <div class="card-subtitle">Compared against ${threshold}% minimum requirement</div>
              </div>
            </div>
            ${C.barChart(subjectBars, { height: 220, threshold })}
          </div>
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">6-Week Attendance Trend</div>
                <div class="card-subtitle">Overall department presenty performance</div>
              </div>
            </div>
            ${C.trendChart(trend, { height: 220, threshold })}
          </div>
        </div>
      </div>
    `;
  }

  function renderFaculty() {
    const state = window.STORE.getState();
    const teachers = window.STORE.getTeachers();
    const activeTeachers = teachers.filter((t) => t.status !== 'Inactive');
    const subjects = window.STORE.getSubjects();
    const threshold = state.meta.threshold;
    const pendingRegs = state.pendingTeachers || [];
    const pendingCount = pendingRegs.filter((r) => r.status === 'Pending').length;

    const regCards = pendingRegs.length ? pendingRegs.map((r) => `
      <div class="reg-card ${r.status.toLowerCase()}">
        <div class="row-between" style="flex-wrap:wrap;gap:10px;">
          <div>
            <div class="font-bold text-sm">${S.esc(r.name)} <span class="text-muted">(${S.esc(r.employeeCode)})</span></div>
            <div class="text-xs text-muted">${S.esc(r.designation)} · ${S.esc(r.qualification)} · ${r.experience} yrs exp · Submitted ${S.formatDisplayDate(r.submittedAt)}</div>
            <div class="text-xs text-secondary mt-1">${icon('mail', 'icon-sm')} ${S.esc(r.email)} · ${icon('phone', 'icon-sm')} ${S.esc(r.phone)}</div>
            ${r.preferredSubjects ? `<div class="text-xs text-muted mt-1">Preferred Subjects: ${S.esc(r.preferredSubjects)}</div>` : ''}
            ${r.status === 'Rejected' && r.rejectionReason ? `<div class="text-xs text-absent mt-1"><strong>Rejected:</strong> ${S.esc(r.rejectionReason)}</div>` : ''}
          </div>
          <div class="row">
            <span class="badge ${r.status === 'Approved' ? 'badge-present' : (r.status === 'Rejected' ? 'badge-absent' : 'badge-late')}">${S.esc(r.status)}</span>
            ${r.status === 'Pending' ? `<button class="btn btn-sm btn-primary" data-action="open-verify-teacher" data-id="${r.id}">${icon('check-circle', 'icon-sm')} Verify &amp; Review</button>` : ''}
          </div>
        </div>
      </div>
    `).join('') : `<p class="text-sm text-muted">No new teacher registrations submitted yet.</p>`;

    const teacherCards = teachers.map((t) => {
      const wl = window.STORE.getTeacherWorkload(t.id);
<<<<<<< HEAD
      const assignedCls = window.STORE.getTeacherAssignedClasses(t.id);
      const isCT = assignedCls.length > 0;
=======
      const isCT = t.id === state.classTeacherId;
>>>>>>> origin/main
      return `
        <div class="card" style="padding:16px;border-left:4px solid ${t.color};">
          <div class="row-between" style="align-items:flex-start;">
            <div class="row" style="gap:10px;">
              <div class="avatar" style="background:${t.color};">${S.esc(t.initials)}</div>
              <div>
                <div class="font-bold text-sm">${S.esc(t.name)}</div>
                <div class="text-xs text-muted">${S.esc(t.designation)}</div>
              </div>
            </div>
            <span class="badge ${t.status === 'Inactive' ? 'badge-absent' : 'badge-present'}">${S.esc(t.status || 'Active')}</span>
          </div>

          <div class="mt-2 row-wrap" style="gap:6px;">
<<<<<<< HEAD
            ${assignedCls.map((c) => `<span class="class-teacher-crown">${icon('crown', 'icon-sm')} CT: ${S.esc(c.shortName)}</span>`).join('')}
=======
            ${isCT ? `<span class="class-teacher-crown">${icon('crown', 'icon-sm')} Class Teacher</span>` : ''}
>>>>>>> origin/main
            <span class="badge badge-neutral">${wl.weeklySlots} lec/wk</span>
            <span class="badge badge-info">${wl.assignedSubjects.length} subject(s)</span>
          </div>

          <div class="text-xs text-muted mt-2">
            <div>${icon('mail', 'icon-sm')} ${S.esc(t.email)}</div>
            <div class="mt-1">${icon('phone', 'icon-sm')} ${S.esc(t.phone)} · ${S.esc(t.office)}</div>
          </div>

          <div class="row-wrap mt-3" style="padding-top:10px;border-top:1px solid var(--border);">
<<<<<<< HEAD
            ${t.status !== 'Inactive' ? `<button class="btn btn-sm btn-soft" data-action="hod-make-ct" data-teacher="${t.id}">${icon('crown', 'icon-sm')} Assign Class Teacher</button>` : ''}
=======
            ${!isCT && t.status !== 'Inactive' ? `<button class="btn btn-sm btn-soft" data-action="hod-make-ct" data-teacher="${t.id}">${icon('crown', 'icon-sm')} Make Class Teacher</button>` : ''}
>>>>>>> origin/main
            <button class="btn btn-sm" data-action="preview-as-teacher" data-teacher="${t.id}">${icon('eye', 'icon-sm')} View Portal</button>
            ${!isCT ? `<button class="btn btn-sm ${t.status === 'Inactive' ? 'btn-success' : 'btn-danger'}" data-action="hod-toggle-teacher" data-teacher="${t.id}">${t.status === 'Inactive' ? 'Activate' : 'Deactivate'}</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    const assignRows = subjects.map((sub) => {
      const stats = (() => {
        let total = 0, attended = 0;
        state.sessions.filter((s) => s.subjectId === sub.id).forEach((s) => {
          Object.values(s.records).forEach((r) => { total++; if (window.STORE.isAttended(r)) attended++; });
        });
        return { count: state.sessions.filter((s) => s.subjectId === sub.id).length, pct: total ? Math.round((attended / total) * 1000) / 10 : 0 };
      })();
      return `
        <tr>
          <td>
            <div class="row" style="gap:8px;">
              <span class="subject-dot" style="background:${sub.color};"></span>
              <div>
                <div class="font-semibold">${S.esc(sub.name)}</div>
                <div class="text-xs text-muted">${S.esc(sub.code)} · ${sub.credits} credits · ${S.esc(sub.room)}</div>
              </div>
            </div>
          </td>
          <td>
            <select class="select" data-action="hod-reassign-subject" data-subject="${sub.id}">
              ${activeTeachers.map((t) => `<option value="${t.id}" ${t.id === sub.teacherId ? 'selected' : ''}>${S.esc(t.name)}</option>`).join('')}
            </select>
          </td>
          <td>${stats.count} sessions</td>
          <td><span class="${stats.pct >= threshold ? 'cell-heat-good' : 'cell-heat-warn'}">${stats.pct}%</span></td>
        </tr>
      `;
    }).join('');

    return `
      <div class="stack">
        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">New Teacher Registrations — HOD Verification Queue</div>
              <div class="card-subtitle">Check real identity, qualification, email &amp; employee code before approving faculty access</div>
            </div>
            <span class="badge ${pendingCount ? 'badge-late' : 'badge-present'}">${pendingCount} Pending</span>
          </div>
          <div class="stack" style="gap:10px;">${regCards}</div>
        </div>

        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">Subject Teachers Directory</div>
              <div class="card-subtitle">Add faculty, toggle active status, or assign the Class Teacher for ${S.esc(state.meta.semester)}</div>
            </div>
            <button class="btn btn-primary" data-action="open-add-teacher-modal">${icon('user-plus', 'icon-sm')} Add Subject Teacher</button>
          </div>
          <div class="grid grid-2">${teacherCards}</div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Subject → Teacher Assignment Matrix</div>
              <div class="card-subtitle">Reassigning a subject updates the timetable, Teacher Portal, Student Portal &amp; Parent Portal immediately</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Subject</th><th>Assigned Subject Teacher</th><th>Logged Lectures</th><th>Avg Presenty</th></tr></thead>
              <tbody>${assignRows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderClasses() {
    const state = window.STORE.getState();
    const threshold = state.meta.threshold;
    const classTeacher = window.STORE.getClassTeacher();
    const progress = window.STORE.getClassProgressReport();
    const db = window.STORE.getDbStatus();
    const subHeads = D.SUBJECTS.map((s) => `<th style="text-align:center;">${S.esc(s.short)}</th>`).join('');

    const progressRows = progress.map(({ student, attendance, marks }) => {
      const subCells = marks.rows.map((r) => `<td style="text-align:center;">${r.total}<div class="text-xs text-muted">${r.grade}</div></td>`).join('');
      const attCls = attendance.pct >= threshold ? 'cell-heat-good' : (attendance.pct >= threshold - 7 ? 'cell-heat-warn' : 'cell-heat-bad');
      return `
        <tr>
          <td class="font-semibold">${S.esc(student.rollNo)}</td>
          <td>
            <div class="font-semibold">${S.esc(student.name)}</div>
            <div class="text-xs text-muted">Parent: ${S.esc(student.parentName)}</div>
          </td>
          ${subCells}
          <td style="text-align:center;" class="font-bold">${marks.pct}%<div class="text-xs text-muted">SGPA ${marks.sgpa}</div></td>
          <td style="text-align:center;"><span class="${attCls}">${attendance.pct}%</span><div class="text-xs text-muted">${attendance.attended}/${attendance.total}</div></td>
        </tr>
      `;
    }).join('');

    const credsRows = window.STORE.getStudents().map((st) => `
      <tr>
        <td class="font-semibold">${S.esc(st.rollNo)}</td>
        <td>${S.esc(st.name)}</td>
        <td><code>${S.esc(window.STORE.getStudentPassword(st.id))}</code></td>
        <td><button class="btn btn-sm" data-action="hod-reset-student-pwd" data-student="${st.id}">${icon('key', 'icon-sm')} Reset Password</button></td>
      </tr>
    `).join('');

    return `
      <div class="stack">
        <div class="card">
          ${S.reportLetterhead(`Class Master Progress & Attendance Report — ${state.meta.semester}`, `Class Teacher: ${classTeacher.name} · Total Enrolled Students: ${window.STORE.getStudents().length}`)}
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Roll No</th><th>Student</th>${subHeads}<th style="text-align:center;">Overall Marks</th><th style="text-align:center;">Presenty</th></tr></thead>
              <tbody>${progressRows}</tbody>
            </table>
          </div>
          <div class="row-wrap mt-3 no-print">
            <button class="btn btn-sm" data-action="export-class-progress-csv">${icon('download', 'icon-sm')} Export Master Report CSV</button>
          </div>
        </div>

        <div class="card no-print">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">${icon('shield', 'icon-sm')} Database Storage (SQLite)</div>
              <div class="card-subtitle">All student profiles, parent contacts, attendance, marks, teachers &amp; timetables are saved in <code>${S.esc(db.dbFile)}</code></div>
            </div>
            <div class="row-wrap">
              <span class="badge ${db.connected ? 'badge-present' : 'badge-late'}">${db.connected ? 'SQLite Connected' : S.esc(db.mode)}</span>
              ${db.connected ? `<a class="btn btn-sm" href="/api/export/db-json" download>${icon('download', 'icon-sm')} Download DB Backup</a>` : ''}
            </div>
          </div>
          <div class="grid grid-4">
            <div style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);">
              <div class="text-xs text-muted font-semibold">STUDENTS TABLE</div>
              <div class="font-bold" style="font-size:20px;">${window.STORE.getStudents().length} rows</div>
            </div>
            <div style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);">
              <div class="text-xs text-muted font-semibold">TEACHERS TABLE</div>
              <div class="font-bold" style="font-size:20px;">${window.STORE.getTeachers().length} rows</div>
            </div>
            <div style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);">
              <div class="text-xs text-muted font-semibold">ATTENDANCE SESSIONS</div>
              <div class="font-bold" style="font-size:20px;">${state.sessions.length} rows</div>
            </div>
            <div style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);">
              <div class="text-xs text-muted font-semibold">TIMETABLE OVERRIDES</div>
              <div class="font-bold" style="font-size:20px;">${(state.timetableOverrides || []).length} active</div>
            </div>
          </div>
        </div>

        <div class="card no-print">
          <div class="card-header">
            <div>
              <div class="card-title">Student Portal Credentials</div>
              <div class="card-subtitle">Students must enter their exact Roll No (ID) and Password to access only their own dashboard</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Student ID (Roll No)</th><th>Student Name</th><th>Current Password</th><th>Action</th></tr></thead>
              <tbody>${credsRows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderTimetableEditor() {
    const state = window.STORE.getState();
    const hours = state.collegeHours || { start: '09:00', end: '16:00', label: 'Regular Shift' };
    const slots = window.STORE.getRegularSlots();
    const overrides = state.timetableOverrides || [];
    const todayStr = S.getTodayStr();

    const slotRows = slots.map((sl) => `
      <tr>
        <td class="font-semibold">${S.esc(sl.start)} – ${S.esc(sl.end)}</td>
        <td>${sl.isBreak ? `<span class="badge badge-late">Break</span> ${S.esc(sl.breakLabel || 'Recess')}` : `<span class="badge badge-info">Lecture / Practical Slot</span>`}</td>
        <td>
          <div class="row">
            <button class="btn btn-sm" data-action="hod-edit-slot" data-slot="${sl.id}">Edit</button>
            <button class="btn btn-sm btn-danger" data-action="hod-delete-slot" data-slot="${sl.id}">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');

    const overrideCards = overrides.length ? overrides.map((ov) => {
      const isActiveNow = todayStr >= ov.fromDate && todayStr <= ov.toDate;
      const pracCount = Object.values(ov.schedule || {}).filter((x) => x && (x.type === 'Practical' || x.type === 'Lab')).length;
      const breakCount = (ov.slots || []).filter((s) => s.isBreak).length;
      return `
        <div class="reg-card ${isActiveNow ? 'approved' : ''}" style="border-left-color:${isActiveNow ? 'var(--present)' : 'var(--accent)'};">
          <div class="row-between" style="flex-wrap:wrap;gap:10px;">
            <div>
              <div class="row-wrap" style="gap:8px;">
                <span class="font-bold text-sm">${S.esc(ov.label)}</span>
                ${isActiveNow ? `<span class="badge badge-present">Active Today</span>` : `<span class="badge badge-neutral">Scheduled</span>`}
              </div>
              <div class="text-xs text-secondary mt-1">
                <strong>Dates:</strong> ${S.formatDisplayDate(ov.fromDate)} → ${S.formatDisplayDate(ov.toDate)}
                &nbsp;·&nbsp; <strong>College Time:</strong> ${S.esc(window.STORE.format12h(ov.collegeStart))} – ${S.esc(window.STORE.format12h(ov.collegeEnd))}
              </div>
              <div class="text-xs text-muted mt-1">${(ov.slots || []).length} total slot(s) · ${breakCount} break(s) · ${pracCount} practical/lab session(s)</div>
            </div>
            <div class="row">
              <button class="btn btn-sm" data-action="open-override-modal" data-id="${ov.id}">Edit Schedule</button>
              <button class="btn btn-sm btn-danger" data-action="hod-delete-override" data-id="${ov.id}">Remove</button>
            </div>
          </div>
        </div>
      `;
    }).join('') : `<p class="text-sm text-muted">No special timing overrides active. Click <strong>Create Special Shift</strong> to set custom college timings (e.g., 12:30 PM – 6:00 PM for today or 1 month).</p>`;

    return `
      <div class="stack">
        <div class="alert alert-info">
          ${icon('lock')}
          <div class="alert-body">
            <div class="alert-title">HOD-Only Timetable &amp; College Timing Control</div>
            Only the HOD can modify college hours, breaks, practicals, and lectures. Changes sync immediately to SQLite database and appear across all Student, Teacher &amp; Parent portals.
          </div>
        </div>

        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">Special Timing Overrides (Today / 1 Week / 1 Month / Custom)</div>
              <div class="card-subtitle">Set a temporary college timing like 12:30 PM – 6:00 PM with custom lecture breaks and practicals</div>
            </div>
            <div class="row-wrap">
              <button class="btn btn-sm btn-soft" data-action="open-override-modal" data-preset="today">Today (12:30–6 PM)</button>
              <button class="btn btn-sm btn-primary" data-action="open-override-modal" data-preset="month">${icon('plus', 'icon-sm')} 1-Month Special Shift</button>
            </div>
          </div>
          <div class="stack" style="gap:10px;">${overrideCards}</div>
        </div>

        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">Regular College Hours &amp; Time Slots</div>
              <div class="card-subtitle">Configure default start/end times, lectures, breaks, and practical slots</div>
            </div>
            <button class="btn btn-sm btn-primary" data-action="hod-add-slot">${icon('plus', 'icon-sm')} Add Slot / Break</button>
          </div>
          <form id="hod-college-hours-form" class="grid grid-3 mb-3" style="align-items:end;">
            <div class="field">
              <label for="ch-label">Shift Label</label>
              <input id="ch-label" class="input" type="text" value="${S.esc(hours.label)}" required />
            </div>
            <div class="field">
              <label for="ch-start">College Start Time</label>
              <input id="ch-start" class="input" type="time" value="${S.esc(hours.start)}" required />
            </div>
            <div class="field">
              <label for="ch-end">College End Time</label>
              <div class="row">
                <input id="ch-end" class="input" type="time" value="${S.esc(hours.end)}" required style="flex:1;" />
                <button type="submit" class="btn btn-primary">Save Hours</button>
              </div>
            </div>
          </form>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Time Slot</th><th>Type / Label</th><th style="width:150px;">Actions</th></tr></thead>
              <tbody>${slotRows}</tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">Edit Regular Weekly Timetable Grid</div>
              <div class="card-subtitle">Click any cell below to assign a Lecture, Practical, Lab, Tutorial, or set it Free</div>
            </div>
            <button class="btn btn-sm no-print" data-action="print-report">${icon('printer', 'icon-sm')} Print</button>
          </div>
          ${S.renderTimetableGrid({ editable: true })}
        </div>
      </div>
    `;
  }

  function renderNotices() {
    return `
      <div class="stack">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Department Circulars &amp; Announcements</div>
              <div class="card-subtitle">Visible across Faculty, Student &amp; Parent portals</div>
            </div>
            <button class="btn btn-sm btn-primary" data-action="open-notice-modal">${icon('plus', 'icon-sm')} Publish Notice</button>
          </div>
          ${S.renderNoticesList()}
        </div>
      </div>
    `;
  }

  window.HOD_VIEWS = {
    dashboard: renderDashboard,
    faculty: renderFaculty,
    timetable: renderTimetableEditor,
    classes: renderClasses,
    notices: renderNotices
  };
})();
