/* ==========================================================================
   Teacher Portal Views
   1. Overview Dashboard
   2. Mark Presenty (Interactive Roll Call with Live Sync)
   3. My Timetable (Own Lectures vs Full Division A)
   4. Students & Leaves (Directory, Remarks, Leave Approvals Queue)
   5. College Reports (Register Heatmap, Defaulters List, Internal Marks, Post Notice)
   ========================================================================== */
(function () {
  const S = window.SHARED;
  const D = window.CAMPUS_DATA;
  const C = window.CHARTS;

  function renderDashboard(ctx) {
    const teacher = window.STORE.getTeacher(ctx.teacherId);
    const classTeacher = window.STORE.getClassTeacher();
    const isCT = teacher.isClassTeacher;
    const wl = window.STORE.getTeacherWorkload(teacher.id);
    const overview = window.STORE.getClassOverview();
    const threshold = window.STORE.getState().meta.threshold;
    const todayDay = S.getTodayDayName();
    const todaySched = D.TIMETABLE[todayDay] || {};
    const myTodayCount = Object.values(todaySched).filter((e) => window.STORE.getSubject(e.subjectId).teacherId === teacher.id).length;
    const pendingLeaves = window.STORE.getState().leaveRequests.filter((l) => l.status === 'Pending');
    const pendingStudents = (window.STORE.getState().pendingStudents || []).filter((s) => s.status === 'Pending');
    const studentCount = window.STORE.getStudents().length;
    const trend = window.STORE.getWeeklyTrend(null);

    const subjectBars = (isCT ? overview.subjectAverages : overview.subjectAverages.filter((sa) => sa.subject.teacherId === teacher.id)).map((sa) => ({
      label: sa.subject.short,
      value: sa.pct,
      color: sa.subject.color
    }));

    const roleBanner = !isCT ? `
      <div class="alert alert-info">
        ${icon('info')}
        <div class="alert-body">
          <div class="alert-title">Subject Teacher View (${wl.assignedSubjects.map((s) => S.esc(s.short)).join(', ') || 'No subjects assigned yet'})</div>
          All-subject progress reports, full class attendance matrix, and leave approvals are managed by the HOD-assigned Class Teacher: <strong>${S.esc(classTeacher.name)}</strong>.
        </div>
      </div>
    ` : '';

    const defaulterRows = overview.defaulters.length
      ? overview.defaulters.map(({ student, stats }) => `
          <div class="row-between" style="padding:10px 12px;border-radius:10px;background:var(--absent-bg);border:1px solid var(--absent-border);">
            <div class="row" style="gap:10px;">
              <div class="avatar avatar-sm" style="background:${student.color};">${student.initials}</div>
              <div>
                <div class="font-bold text-sm">${S.esc(student.name)} <span class="text-muted">(${student.rollNo})</span></div>
                <div class="text-xs text-absent">Parent: ${S.esc(student.parentName)} · ${S.esc(student.parentPhone)}</div>
              </div>
            </div>
            <div class="row">
              <span class="badge badge-absent">${stats.pct}%</span>
              <button class="btn btn-sm" data-action="open-remark-modal" data-student="${student.id}" data-type="Alert">Alert</button>
            </div>
          </div>
        `).join('')
      : `<div class="alert alert-success">${icon('check-circle')}<div class="alert-body">Every student in Division A is currently above ${threshold}% presenty!</div></div>`;

    return `
      <div class="stack">
        ${isCT && pendingStudents.length ? `
        <div class="alert alert-warning">
          ${icon('user-plus')}
          <div class="alert-body">
            <div class="alert-title">${pendingStudents.length} New Student Registration(s) Awaiting Your Verification</div>
            Please check student identity, DOB, mobile, and parent details before approving admission into the portal.
          </div>
          <button class="btn btn-sm btn-primary" data-action="nav" data-page="students">Verify Now</button>
        </div>` : ''}
        ${roleBanner}
        <div class="hero-banner">
          <div class="row" style="gap:16px;">
            <div class="avatar avatar-lg" style="background:${teacher.color};">${teacher.initials}</div>
            <div>
              <div class="row-wrap" style="gap:8px;">
                <h2>${S.esc(teacher.name)}</h2>
                ${isCT ? `<span class="class-teacher-crown">${icon('crown', 'icon-sm')} Class Teacher</span>` : `<span class="badge badge-neutral">Subject Teacher</span>`}
              </div>
              <div class="text-sm text-secondary mt-1">${S.esc(teacher.designation)} · ${S.esc(teacher.department)}</div>
              <div class="text-xs text-muted mt-1">${S.esc(teacher.office)} · ${isCT ? `Advising <strong>${studentCount} students</strong> in ${S.esc(window.STORE.getState().meta.semester)}` : `Teaching: ${wl.assignedSubjects.map((s) => S.esc(s.short)).join(', ') || 'None assigned'}`}</div>
            </div>
          </div>
          <div class="row-wrap">
            ${isCT ? `<button class="btn" data-action="open-reports-tab" data-tab="progress">${icon('award', 'icon-sm')} All-Subject Progress</button>` : ''}
            <button class="btn" data-action="open-notice-modal">${icon('bell', 'icon-sm')} Post Notice</button>
            <button class="btn btn-primary" data-action="nav" data-page="mark">${icon('check-square', 'icon-sm')} Mark Presenty</button>
          </div>
        </div>

        <div class="grid grid-4">
          <div class="kpi-card">
            <div>
              <div class="kpi-label">${isCT ? 'Class Avg Presenty' : 'My Subjects Avg'}</div>
              <div class="kpi-value" style="color:${C.pctColor(isCT ? overview.avgPct : wl.avgPct, threshold)};">${isCT ? overview.avgPct : wl.avgPct}%</div>
              <div class="kpi-meta">${isCT ? `${studentCount} enrolled students` : `${wl.assignedSubjects.length} assigned subject(s)`}</div>
            </div>
            <div class="kpi-icon-box">${icon('users')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Defaulters (&lt;${threshold}%)</div>
              <div class="kpi-value ${overview.defaulters.length ? 'text-absent' : 'text-present'}">${overview.defaulters.length}</div>
              <div class="kpi-meta">Need parent attention</div>
            </div>
            <div class="kpi-icon-box">${icon('alert-triangle')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">My Lectures Today</div>
              <div class="kpi-value">${myTodayCount}</div>
              <div class="kpi-meta">${todayDay} · ${wl.weeklySlots} lectures/week</div>
            </div>
            <div class="kpi-icon-box">${icon('clock')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">${isCT ? 'Pending Leaves' : 'Class Students'}</div>
              <div class="kpi-value">${isCT ? pendingLeaves.length : studentCount}</div>
              <div class="kpi-meta">${isCT ? (pendingLeaves.length ? 'Awaiting your review' : 'All caught up') : `Advisor: ${S.esc(classTeacher.name.replace('Prof. ', ''))}`}</div>
            </div>
            <div class="kpi-icon-box">${icon(isCT ? 'clipboard' : 'graduation-cap')}</div>
          </div>
        </div>

        <div class="grid grid-asymmetric">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Today's Teaching Schedule</div>
                <div class="card-subtitle">${todayDay}, ${S.formatDisplayDate(S.getTodayStr())} — Click Take Presenty to open roll call</div>
              </div>
              <button class="btn btn-sm" data-action="nav" data-page="timetable">Weekly Grid</button>
            </div>
            ${S.renderDayTimeline({ dayName: todayDay, teacherId: teacher.id })}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Defaulters Watchlist</div>
                <div class="card-subtitle">Students below ${threshold}% threshold</div>
              </div>
              <button class="btn btn-sm" data-action="open-reports-tab" data-tab="defaulters">Full Report</button>
            </div>
            <div class="stack" style="gap:9px;">${defaulterRows}</div>
          </div>
        </div>

        <div class="grid grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Subject-wise Class Average</div>
                <div class="card-subtitle">Aggregate presenty across Division A</div>
              </div>
            </div>
            ${C.barChart(subjectBars, { height: 220, threshold })}
          </div>
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">6-Week Attendance Trend</div>
                <div class="card-subtitle">Division A overall presenty trajectory</div>
              </div>
            </div>
            ${C.trendChart(trend, { height: 220, threshold })}
          </div>
        </div>
      </div>
    `;
  }

  function renderMarkPresenty(ctx) {
    const rc = ctx.ui.rollcall;
    const existing = window.STORE.getSession(rc.date, rc.slotId);
    const sub = window.STORE.getSubject(rc.subjectId);
    const query = (rc.search || '').trim().toLowerCase();

    const allStudents = window.STORE.getStudents();
    const students = allStudents.filter((st) =>
      !query || st.name.toLowerCase().includes(query) || st.rollNo.toLowerCase().includes(query)
    );

    const allRecords = rc.records || {};
    const count = { P: 0, A: 0, L: 0, E: 0 };
    allStudents.forEach((st) => {
      const code = allRecords[st.id] || 'P';
      count[code] = (count[code] || 0) + 1;
    });
    const pctNow = allStudents.length ? Math.round(((count.P + count.L + count.E) / allStudents.length) * 1000) / 10 : 0;

    const rows = students.map((st) => {
      const code = allRecords[st.id] || 'P';
      const note = (rc.notes && rc.notes[st.id]) || '';
      const overall = window.STORE.computeAttendanceStats(st.id);
      return `
        <tr>
          <td class="font-semibold">${S.esc(st.rollNo)}</td>
          <td>
            <div class="row" style="gap:10px;">
              <div class="avatar avatar-sm" style="background:${st.color};">${st.initials}</div>
              <div>
                <div class="font-semibold">${S.esc(st.name)}</div>
                <div class="text-xs text-muted">Overall: <strong class="${overall.pct < 75 ? 'text-absent' : ''}">${overall.pct}%</strong></div>
              </div>
            </div>
          </td>
          <td>
            <div class="status-group" role="group" aria-label="Attendance for ${S.esc(st.name)}">
              ${['P', 'A', 'L', 'E'].map((c) => `
                <button type="button" class="status-btn ${c} ${code === c ? 'active' : ''}"
                  data-action="rc-set-status" data-student="${st.id}" data-status="${c}"
                  title="${S.statusMeta(c).label}">${c}</button>
              `).join('')}
            </div>
          </td>
          <td>
            <input class="input" style="width:100%;min-width:160px;padding:6px 10px;" type="text"
              placeholder="Optional note..." value="${S.esc(note)}"
              data-action="rc-set-note" data-student="${st.id}" />
          </td>
        </tr>
      `;
    }).join('');

    return `
      <div class="stack">
        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">Mark Lecture Presenty (Roll Call)</div>
              <div class="card-subtitle">Changes sync immediately to both Student and Parent portals</div>
            </div>
            ${existing ? `<span class="badge badge-info">Editing saved session (${S.esc(existing.savedAt)})</span>` : `<span class="badge badge-late">Unsaved lecture</span>`}
          </div>

          <div class="grid grid-3 mb-3">
            <div class="field">
              <label>Lecture Date</label>
              <input class="input" type="date" value="${rc.date}" data-action="rc-change-date" />
            </div>
            <div class="field">
              <label>Lecture Time Slot</label>
              <select class="select" data-action="rc-change-slot">
                ${window.STORE.getEffectiveSchedule(rc.date).slots.filter((sl) => !sl.isBreak).map((sl) => `
                  <option value="${sl.id}" ${rc.slotId === sl.id ? 'selected' : ''}>${S.esc(sl.label)}</option>
                `).join('')}
              </select>
            </div>
            <div class="field">
              <label>Subject</label>
              <select class="select" data-action="rc-change-subject">
                ${D.SUBJECTS.map((s) => `
                  <option value="${s.id}" ${rc.subjectId === s.id ? 'selected' : ''}>${S.esc(s.code)} — ${S.esc(s.name)}</option>
                `).join('')}
              </select>
            </div>
          </div>

          <div class="row-between mb-3" style="flex-wrap:wrap;gap:10px;">
            <div class="search-box">
              ${icon('search', 'icon-sm')}
              <input class="input" type="text" placeholder="Search roll no or name..." value="${S.esc(rc.search || '')}" data-action="rc-search" />
            </div>
            <div class="row-wrap">
              <button class="btn btn-sm btn-success" data-action="rc-mark-all" data-status="P">Mark All Present</button>
              <button class="btn btn-sm btn-danger" data-action="rc-mark-all" data-status="A">Mark All Absent</button>
              <span class="text-xs text-muted">Key: <strong>P</strong>=Present · <strong>A</strong>=Absent · <strong>L</strong>=Late · <strong>E</strong>=Excused</span>
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th style="width:100px;">Roll No</th><th>Student</th><th>Status</th><th>Note (visible to Student &amp; Parent)</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>

          <div class="rollcall-sticky-bar">
            <div class="row-wrap">
              <span class="badge badge-present">Present: ${count.P}</span>
              <span class="badge badge-absent">Absent: ${count.A}</span>
              <span class="badge badge-late">Late: ${count.L}</span>
              <span class="badge badge-excused">Excused: ${count.E}</span>
              <strong class="text-sm" style="margin-left:6px;">Lecture Rate: ${pctNow}%</strong>
            </div>
            <button class="btn btn-primary" data-action="rc-save">${icon('check-circle', 'icon-sm')} ${existing ? 'Update Attendance' : 'Save Attendance'} for ${S.esc(sub?.short || '')}</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderTimetable(ctx) {
    const teacher = window.STORE.getTeacher(ctx.teacherId);
    const onlyMine = !!ctx.ui.ttOnlyMine;
    return `
      <div class="stack">
        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;align-items:center;">
            <div>
              <div class="card-title">Teaching Timetable — ${S.esc(teacher.name)}</div>
              <div class="card-subtitle">Highlighted blocks show your assigned lectures &amp; labs</div>
            </div>
            <div class="row-wrap no-print">
              <div class="tabs">
                <button class="tab-btn ${!onlyMine ? 'active' : ''}" data-action="set-tt-mine" data-mine="0">Full Division A</button>
                <button class="tab-btn ${onlyMine ? 'active' : ''}" data-action="set-tt-mine" data-mine="1">My Classes Only</button>
              </div>
              <button class="btn btn-sm" data-action="print-report">${icon('printer', 'icon-sm')} Print</button>
            </div>
          </div>
          ${S.renderTimetableGrid({ highlightTeacherId: teacher.id, onlyMine })}
        </div>
      </div>
    `;
  }

  function renderStudents(ctx) {
    const teacher = window.STORE.getTeacher(ctx.teacherId);
    const classTeacher = window.STORE.getClassTeacher();
    const isCT = teacher.isClassTeacher;
    const q = (ctx.ui.studentSearch || '').trim().toLowerCase();
    const threshold = window.STORE.getState().meta.threshold;
    const overview = window.STORE.getClassOverview();
    const filtered = overview.students.filter(({ student }) =>
      !q || student.name.toLowerCase().includes(q) || student.rollNo.toLowerCase().includes(q)
    );
    const leaves = window.STORE.getState().leaveRequests;
    const pendingRegs = window.STORE.getState().pendingStudents || [];
    const pendingRegCount = pendingRegs.filter((r) => r.status === 'Pending').length;

    const regCards = pendingRegs.length ? pendingRegs.map((r) => `
      <div class="reg-card ${r.status.toLowerCase()}">
        <div class="row-between" style="flex-wrap:wrap;gap:10px;">
          <div>
            <div class="font-bold text-sm">${S.esc(r.name)} <span class="text-muted">(${S.esc(r.rollNo)})</span></div>
            <div class="text-xs text-muted">DOB: ${S.formatDisplayDate(r.dob)} · ${S.esc(r.gender)} · Submitted ${S.formatDisplayDate(r.submittedAt)}</div>
            <div class="text-xs text-secondary mt-1">${icon('mail', 'icon-sm')} ${S.esc(r.email)} · ${icon('phone', 'icon-sm')} ${S.esc(r.phone)}</div>
            <div class="text-xs text-muted mt-1">Parent: <strong>${S.esc(r.parentName)}</strong> (${S.esc(r.parentRelation)}) · ${S.esc(r.parentPhone)} · ${S.esc(r.parentEmail)}</div>
            ${r.status === 'Rejected' && r.rejectionReason ? `<div class="text-xs text-absent mt-1"><strong>Rejected:</strong> ${S.esc(r.rejectionReason)}</div>` : ''}
          </div>
          <div class="row">
            <span class="badge ${r.status === 'Approved' ? 'badge-present' : (r.status === 'Rejected' ? 'badge-absent' : 'badge-late')}">${S.esc(r.status)}</span>
            ${r.status === 'Pending' ? `<button class="btn btn-sm btn-primary" data-action="open-verify-student" data-id="${r.id}">${icon('check-circle', 'icon-sm')} Verify &amp; Review</button>` : ''}
          </div>
        </div>
      </div>
    `).join('') : `<p class="text-sm text-muted">No new student registration applications yet.</p>`;

    const studentRows = filtered.map(({ student, stats }) => {
      const m = window.STORE.getStudentMarksSummary(student.id);
      return `
        <tr>
          <td class="font-semibold">${S.esc(student.rollNo)}</td>
          <td>
            <div class="row" style="gap:10px;">
              <div class="avatar avatar-sm" style="background:${student.color};">${student.initials}</div>
              <div>
                <div class="font-semibold">${S.esc(student.name)}</div>
                <div class="text-xs text-muted">${S.esc(student.email)}</div>
              </div>
            </div>
          </td>
          <td>
            <div class="font-semibold text-sm">${S.esc(student.parentName)}</div>
            <div class="text-xs text-muted">${S.esc(student.parentPhone)}</div>
          </td>
          <td>
            <span class="${stats.pct >= threshold ? 'cell-heat-good' : (stats.pct >= threshold - 7 ? 'cell-heat-warn' : 'cell-heat-bad')}">${stats.pct}%</span>
            <div class="text-xs text-muted mt-1">${stats.attended}/${stats.total}</div>
          </td>
          <td>
            <div class="font-semibold">${m.pct}%</div>
            <div class="text-xs text-muted">SGPA ${m.sgpa}</div>
          </td>
          <td><span class="badge ${student.feeStatus === 'Paid' ? 'badge-present' : 'badge-absent'}">${S.esc(student.feeStatus)}</span></td>
          <td>
            <div class="row">
              <button class="btn btn-sm" data-action="open-remark-modal" data-student="${student.id}">${icon('message-square', 'icon-sm')} Remark</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    const leaveRows = leaves.length ? leaves.map((l) => {
      const st = window.STORE.getStudent(l.studentId);
      return `
        <tr>
          <td>
            <div class="font-semibold">${S.esc(st?.name || l.studentId)}</div>
            <div class="text-xs text-muted">${S.esc(st?.rollNo || '')} · via ${S.esc(l.submittedBy)}</div>
          </td>
          <td>${S.formatDisplayDate(l.fromDate)} → ${S.formatDisplayDate(l.toDate)}</td>
          <td style="max-width:260px;">${S.esc(l.reason)}</td>
          <td><span class="badge ${l.status === 'Approved' ? 'badge-present' : (l.status === 'Rejected' ? 'badge-absent' : 'badge-late')}">${S.esc(l.status)}</span></td>
          <td>
            ${l.status === 'Pending' ? `
              <div class="row">
                <button class="btn btn-sm btn-success" data-action="review-leave" data-id="${l.id}" data-status="Approved">Approve</button>
                <button class="btn btn-sm btn-danger" data-action="review-leave" data-id="${l.id}" data-status="Rejected">Reject</button>
              </div>
            ` : `<span class="text-xs text-muted">${S.esc(l.teacherNote || 'Reviewed')}</span>`}
          </td>
        </tr>
      `;
    }).join('') : `<tr><td colspan="5" class="text-muted">No leave requests found.</td></tr>`;

    return `
      <div class="stack">
        ${isCT ? `
        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">New Student Registrations — Verification Queue <span class="class-teacher-crown" style="margin-left:6px;">${icon('crown', 'icon-sm')} Class Teacher Privilege</span></div>
              <div class="card-subtitle">Verify real student identity, DOB, mobile &amp; parent details before approving login access</div>
            </div>
            <span class="badge ${pendingRegCount ? 'badge-late' : 'badge-present'}">${pendingRegCount} Pending</span>
          </div>
          <div class="stack" style="gap:10px;">${regCards}</div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Leave Applications Queue <span class="class-teacher-crown" style="margin-left:6px;">${icon('crown', 'icon-sm')} Class Teacher Privilege</span></div>
              <div class="card-subtitle">Approve or reject requests submitted by students or parents</div>
            </div>
            <span class="badge badge-accent">${leaves.filter((l) => l.status === 'Pending').length} Pending</span>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Student</th><th>Dates</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>${leaveRows}</tbody>
            </table>
          </div>
        </div>` : `
        <div class="alert alert-info">
          ${icon('info')}
          <div class="alert-body">
            <div class="alert-title">Approvals Restricted to Class Teacher</div>
            Only the HOD-assigned Class Teacher (<strong>${S.esc(classTeacher.name)}</strong>) can verify new student registrations and approve leave requests. You can still view the roster and send remarks below.
          </div>
        </div>`}

        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">Student &amp; Parent Directory — Div A</div>
              <div class="card-subtitle">View verified student &amp; parent details and send advisor remarks</div>
            </div>
            <div class="search-box">
              ${icon('search', 'icon-sm')}
              <input class="input" type="text" placeholder="Search student..." value="${S.esc(ctx.ui.studentSearch || '')}" data-action="search-students" />
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Roll No</th><th>Student</th><th>Parent Contact</th><th>Presenty</th><th>Academics</th><th>Fees</th><th>Actions</th></tr></thead>
              <tbody>${studentRows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderReports(ctx) {
    const teacher = window.STORE.getTeacher(ctx.teacherId);
    const isCT = teacher.isClassTeacher;
    const classTeacher = window.STORE.getClassTeacher();
    const wl = window.STORE.getTeacherWorkload(teacher.id);
    const allowedDefaultTab = isCT ? 'progress' : 'marks';
    const tab = ctx.ui.reportTab || allowedDefaultTab;
    const threshold = window.STORE.getState().meta.threshold;
    const overview = window.STORE.getClassOverview();

    let bodyHtml = '';
    if (tab === 'progress') {
      if (!isCT) {
        bodyHtml = `<div class="alert alert-info">${icon('lock')}<div class="alert-body"><div class="alert-title">Class Teacher Only Report</div>Complete all-subject progress reports for all ${window.STORE.getStudents().length} students are accessible to the assigned Class Teacher (<strong>${S.esc(classTeacher.name)}</strong>) and the HOD.</div></div>`;
      } else {
        const progress = window.STORE.getClassProgressReport();
        const subHeads = D.SUBJECTS.map((s) => `<th style="text-align:center;">${S.esc(s.short)}</th>`).join('');
        const rows = progress.map(({ student, attendance, marks }) => {
          const cells = marks.rows.map((r) => `<td style="text-align:center;"><strong>${r.total}</strong><div class="text-xs text-muted">${r.grade}</div></td>`).join('');
          const attCls = attendance.pct >= threshold ? 'cell-heat-good' : (attendance.pct >= threshold - 7 ? 'cell-heat-warn' : 'cell-heat-bad');
          return `
            <tr>
              <td class="font-semibold">${S.esc(student.rollNo)}</td>
              <td><div class="font-semibold">${S.esc(student.name)}</div><div class="text-xs text-muted">Parent: ${S.esc(student.parentName)}</div></td>
              ${cells}
              <td style="text-align:center;"><strong>${marks.pct}%</strong><div class="text-xs text-muted">SGPA ${marks.sgpa}</div></td>
              <td style="text-align:center;"><span class="${attCls}">${attendance.pct}%</span></td>
            </tr>
          `;
        }).join('');
        bodyHtml = `
          ${S.reportLetterhead('Class All-Subject Progress & Presenty Report', `Class Teacher: ${teacher.name} · Total Students: ${window.STORE.getStudents().length} · ${window.STORE.getState().meta.semester}`)}
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Roll No</th><th>Student</th>${subHeads}<th style="text-align:center;">Aggregate</th><th style="text-align:center;">Presenty</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
          <div class="row-wrap mt-3 no-print">
            <button class="btn btn-sm" data-action="export-class-progress-csv">${icon('download', 'icon-sm')} Export Progress CSV</button>
          </div>
        `;
      }
    } else if (tab === 'register') {
      const subHeads = D.SUBJECTS.map((s) => `<th style="text-align:center;">${S.esc(s.short)}</th>`).join('');
      const rows = window.STORE.getStudents().map((st) => {
        const overall = window.STORE.computeAttendanceStats(st.id);
        const cells = D.SUBJECTS.map((sub) => {
          const sb = window.STORE.computeAttendanceStats(st.id, sub.id);
          const cls = sb.pct >= threshold ? 'cell-heat-good' : (sb.pct >= threshold - 7 ? 'cell-heat-warn' : 'cell-heat-bad');
          return `<td style="text-align:center;"><span class="${cls}">${sb.pct}%</span></td>`;
        }).join('');
        const ovCls = overall.pct >= threshold ? 'cell-heat-good' : (overall.pct >= threshold - 7 ? 'cell-heat-warn' : 'cell-heat-bad');
        return `
          <tr>
            <td class="font-semibold">${S.esc(st.rollNo)}</td>
            <td class="font-semibold">${S.esc(st.name)}</td>
            ${cells}
            <td style="text-align:center;"><span class="${ovCls}">${overall.pct}%</span></td>
          </tr>
        `;
      }).join('');

      bodyHtml = `
        ${S.reportLetterhead('Class Attendance Register Matrix', 'Subject-wise Presenty Percentage Heatmap — Division A')}
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Roll No</th><th>Student Name</th>${subHeads}<th style="text-align:center;">Aggregate</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="row-wrap mt-3 no-print">
          <button class="btn btn-sm" data-action="export-class-register-csv">${icon('download', 'icon-sm')} Export Register CSV</button>
        </div>
      `;
    } else if (tab === 'defaulters') {
      const rows = overview.defaulters.length ? overview.defaulters.map(({ student, stats }) => `
        <tr>
          <td class="font-semibold">${S.esc(student.rollNo)}</td>
          <td><div class="font-semibold">${S.esc(student.name)}</div><div class="text-xs text-muted">${S.esc(student.email)}</div></td>
          <td>${stats.attended} / ${stats.total}</td>
          <td><span class="cell-heat-bad">${stats.pct}%</span></td>
          <td class="font-semibold text-absent">${stats.needed} lectures</td>
          <td>
            <div class="font-semibold text-sm">${S.esc(student.parentName)}</div>
            <div class="text-xs text-muted">${S.esc(student.parentPhone)}</div>
          </td>
          <td class="no-print">
            <button class="btn btn-sm btn-danger" data-action="open-remark-modal" data-student="${student.id}" data-type="Alert">Send Alert</button>
          </td>
        </tr>
      `).join('') : `<tr><td colspan="7" class="text-present font-semibold" style="text-align:center;padding:24px;">No defaulters! All students meet the ${threshold}% presenty threshold.</td></tr>`;

      bodyHtml = `
        ${S.reportLetterhead(`Defaulters List (Below ${threshold}% Presenty)`, `${overview.defaulters.length} student(s) require immediate parent follow-up`)}
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Roll No</th><th>Student</th><th>Attended</th><th>Presenty</th><th>Needed for ${threshold}%</th><th>Parent Contact</th><th class="no-print">Action</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="mt-3 no-print">
          <button class="btn btn-sm" data-action="export-defaulters-csv">${icon('download', 'icon-sm')} Export Defaulters CSV</button>
        </div>
      `;
    } else if (tab === 'marks') {
      const editableSubjects = isCT ? D.SUBJECTS : (wl.assignedSubjects.length ? wl.assignedSubjects : D.SUBJECTS);
      const selectedSub = editableSubjects.some((s) => s.id === ctx.ui.marksSubject) ? ctx.ui.marksSubject : editableSubjects[0].id;
      const subObj = window.STORE.getSubject(selectedSub);
      const rows = window.STORE.getStudents().map((st) => {
        const m = (window.STORE.getState().marks[st.id] || {})[selectedSub] || { ut1: 0, ut2: 0, mid: 0, lab: 0 };
        const total = m.ut1 + m.ut2 + m.mid + m.lab;
        return `
          <tr>
            <td class="font-semibold">${S.esc(st.rollNo)}</td>
            <td class="font-semibold">${S.esc(st.name)}</td>
            <td><input class="input" style="width:68px;padding:5px 8px;" type="number" min="0" max="20" value="${m.ut1}" data-action="edit-mark" data-student="${st.id}" data-subject="${selectedSub}" data-field="ut1" /></td>
            <td><input class="input" style="width:68px;padding:5px 8px;" type="number" min="0" max="20" value="${m.ut2}" data-action="edit-mark" data-student="${st.id}" data-subject="${selectedSub}" data-field="ut2" /></td>
            <td><input class="input" style="width:68px;padding:5px 8px;" type="number" min="0" max="30" value="${m.mid}" data-action="edit-mark" data-student="${st.id}" data-subject="${selectedSub}" data-field="mid" /></td>
            <td><input class="input" style="width:68px;padding:5px 8px;" type="number" min="0" max="30" value="${m.lab}" data-action="edit-mark" data-student="${st.id}" data-subject="${selectedSub}" data-field="lab" /></td>
            <td class="font-bold">${total} / 100</td>
          </tr>
        `;
      }).join('');

      bodyHtml = `
        <div class="row-between mb-3" style="flex-wrap:wrap;gap:12px;">
          <div>
            <div class="card-title">Internal Marks Sheet — ${S.esc(subObj.name)}</div>
            <div class="card-subtitle">${isCT ? 'Class Teacher can review all subjects' : 'Showing your HOD-assigned subject(s)'} · Edits sync live to Student &amp; Parent portals</div>
          </div>
          <select class="select" data-action="set-marks-subject">
            ${editableSubjects.map((s) => `<option value="${s.id}" ${selectedSub === s.id ? 'selected' : ''}>${S.esc(s.code)} — ${S.esc(s.name)}</option>`).join('')}
          </select>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Roll No</th><th>Student</th><th>UT-1 (/20)</th><th>UT-2 (/20)</th><th>Mid-Sem (/30)</th><th>Lab/TW (/30)</th><th>Total</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    } else if (tab === 'notices') {
      bodyHtml = `
        <div class="row-between mb-3">
          <div>
            <div class="card-title">College Circulars &amp; Announcements</div>
            <div class="card-subtitle">Notices appear instantly on Student and Parent dashboards</div>
          </div>
          <button class="btn btn-sm btn-primary" data-action="open-notice-modal">${icon('plus', 'icon-sm')} Publish Notice</button>
        </div>
        ${S.renderNoticesList()}
      `;
    }

    return `
      <div class="stack">
        <div class="tabs no-print">
          ${isCT ? `<button class="tab-btn ${tab === 'progress' ? 'active' : ''}" data-action="set-report-tab" data-tab="progress">${icon('crown', 'icon-sm')} All-Subject Progress</button>` : ''}
          <button class="tab-btn ${tab === 'register' ? 'active' : ''}" data-action="set-report-tab" data-tab="register">${icon('check-square', 'icon-sm')} Attendance Register</button>
          <button class="tab-btn ${tab === 'defaulters' ? 'active' : ''}" data-action="set-report-tab" data-tab="defaulters">${icon('alert-triangle', 'icon-sm')} Defaulters (${overview.defaulters.length})</button>
          <button class="tab-btn ${tab === 'marks' ? 'active' : ''}" data-action="set-report-tab" data-tab="marks">${icon('award', 'icon-sm')} Internal Marks</button>
          <button class="tab-btn ${tab === 'notices' ? 'active' : ''}" data-action="set-report-tab" data-tab="notices">${icon('bell', 'icon-sm')} Notices</button>
        </div>
        <div class="card">${bodyHtml}</div>
      </div>
    `;
  }

  window.TEACHER_VIEWS = {
    dashboard: renderDashboard,
    mark: renderMarkPresenty,
    timetable: renderTimetable,
    students: renderStudents,
    reports: renderReports
  };
})();
