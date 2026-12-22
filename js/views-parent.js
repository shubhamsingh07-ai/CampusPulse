/* ==========================================================================
   Parent Portal Views
   1. Overview Dashboard (Child summary, alerts, today's lectures, remarks)
   2. Ward's Presenty (Calendar, missed lectures log, submit absence note)
   3. Ward's Timetable (Weekly & Day schedule)
   4. College Reports (Printable Progress Report Card, Exams, Fees, Remarks, Notices)
   ========================================================================== */
(function () {
  const S = window.SHARED;
  const D = window.CAMPUS_DATA;
  const C = window.CHARTS;

  function renderDashboard(ctx) {
    const st = window.STORE.getStudent(ctx.studentId);
    const stats = window.STORE.computeAttendanceStats(st.id);
    const breakdown = window.STORE.getStudentSubjectBreakdown(st.id);
    const marks = window.STORE.getStudentMarksSummary(st.id);
    const threshold = window.STORE.getState().meta.threshold;
    const recentAbs = window.STORE.getRecentAbsences(st.id, 10);
    const advisor = window.STORE.getClassTeacher();
    const balance = st.feeTotal - st.feePaid;
    const todayDay = S.getTodayDayName();

    const alertBanner = stats.pct < threshold ? `
      <div class="alert alert-danger">
        ${icon('alert-triangle')}
        <div class="alert-body">
          <div class="alert-title">Urgent: ${S.esc(st.name)}'s Presenty is ${stats.pct}% (Below ${threshold}%)</div>
          Your ward must attend the next <strong>${stats.needed} consecutive lecture(s)</strong> to meet end-semester exam eligibility. Please contact Class Advisor <strong>${S.esc(advisor.name)}</strong> (${S.esc(advisor.phone)}).
        </div>
        <button class="btn btn-sm btn-danger" data-action="nav" data-page="presenty">Inspect Absences</button>
      </div>
    ` : (recentAbs.length ? `
      <div class="alert alert-warning">
        ${icon('bell')}
        <div class="alert-body">
          <div class="alert-title">Recent Attendance Notification</div>
          ${S.esc(st.name)} had <strong>${recentAbs.length}</strong> absent/late mark(s) in the last 10 days. Overall presenty remains healthy at <strong>${stats.pct}%</strong>.
        </div>
        <button class="btn btn-sm" data-action="nav" data-page="presenty">View Log</button>
      </div>
    ` : '');

    const subjectRows = breakdown.map(({ subject, stats: sb }) => {
      const col = C.pctColor(sb.pct, threshold);
      return `
        <div style="display:flex;align-items:center;gap:12px;">
          <span class="subject-dot" style="background:${subject.color};"></span>
          <div style="flex:1;min-width:0;">
            <div class="row-between text-sm">
              <span class="font-semibold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${S.esc(subject.name)}</span>
              <strong style="color:${col};">${sb.pct}% <span class="text-xs text-muted">(${sb.attended}/${sb.total})</span></strong>
            </div>
            <div class="progress-track mt-1">
              <div class="progress-fill" style="width:${Math.min(100, sb.pct)}%;background:${col};"></div>
              <div class="progress-threshold" style="left:${threshold}%;"></div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    const recentAbsHtml = recentAbs.length ? recentAbs.slice(0, 5).map((sess) => {
      const sub = window.STORE.getSubject(sess.subjectId);
      const slot = window.STORE.getSlot(sess.slotId);
      return `
        <div class="row-between" style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);">
          <div>
            <div class="font-semibold text-sm">${S.esc(sub.name)}</div>
            <div class="text-xs text-muted">${S.formatDisplayDate(sess.date)} · ${S.esc(slot?.label || sess.slotId)}${sess.notes?.[st.id] ? ` · ${S.esc(sess.notes[st.id])}` : ''}</div>
          </div>
          ${S.statusBadge(sess.records[st.id])}
        </div>
      `;
    }).join('') : `<p class="text-sm text-present font-semibold">Great news — no absences or late arrivals in the last 10 days!</p>`;

    return `
      <div class="stack">
        ${alertBanner}

        <div class="hero-banner">
          <div class="row" style="gap:16px;">
            ${C.donutRing(stats.pct, { size: 96, stroke: 9, label: 'Presenty', threshold })}
            <div>
              <div class="text-xs font-semibold text-accent" style="text-transform:uppercase;letter-spacing:0.05em;">Parent Monitoring Portal · ${S.esc(st.parentName)} (${S.esc(st.parentRelation)})</div>
              <div class="row-wrap mt-1" style="gap:8px;">
                <h2>Ward: ${S.esc(st.name)}</h2>
                ${S.standingBadge(stats.pct, threshold)}
              </div>
              <div class="text-sm text-secondary mt-1">Roll No: <strong>${S.esc(st.rollNo)}</strong> · ${S.esc(window.STORE.getState().meta.semester)} · Advisor: ${S.esc(advisor.name)}</div>
            </div>
          </div>
          <div class="row-wrap">
            <button class="btn" data-action="open-reports-tab" data-tab="reportcard">${icon('file-text', 'icon-sm')} Report Card</button>
            <button class="btn btn-primary" data-action="open-leave-modal">${icon('send', 'icon-sm')} Submit Absence Note</button>
          </div>
        </div>

        <div class="grid grid-4">
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Ward's Presenty</div>
              <div class="kpi-value" style="color:${C.pctColor(stats.pct, threshold)};">${stats.pct}%</div>
              <div class="kpi-meta">${stats.attended} of ${stats.total} lectures</div>
            </div>
            <div class="kpi-icon-box">${icon('user-check')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Total Absences</div>
              <div class="kpi-value ${stats.absent > 10 ? 'text-absent' : ''}">${stats.absent}</div>
              <div class="kpi-meta">${stats.late} late arrivals</div>
            </div>
            <div class="kpi-icon-box">${icon('x-circle')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Academic Avg</div>
              <div class="kpi-value">${marks.pct}%</div>
              <div class="kpi-meta">Projected SGPA ${marks.sgpa}</div>
            </div>
            <div class="kpi-icon-box">${icon('award')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Fee Status</div>
              <div class="kpi-value ${balance > 0 ? 'text-absent' : 'text-present'}" style="font-size:23px;">${balance > 0 ? `₹${balance.toLocaleString('en-IN')}` : 'Paid'}</div>
              <div class="kpi-meta">${balance > 0 ? `Due ${S.esc(st.feeDueDate)}` : 'All dues cleared'}</div>
            </div>
            <div class="kpi-icon-box">${icon('credit-card')}</div>
          </div>
        </div>

        <div class="grid grid-asymmetric">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Today's Lecture Status</div>
                <div class="card-subtitle">${todayDay}, ${S.formatDisplayDate(S.getTodayStr())}</div>
              </div>
              <button class="btn btn-sm" data-action="nav" data-page="timetable">Full Timetable</button>
            </div>
            ${S.renderDayTimeline({ dayName: todayDay, studentId: st.id })}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Recent Absences / Late Marks</div>
                <div class="card-subtitle">Last 10 days</div>
              </div>
              <button class="btn btn-sm" data-action="nav" data-page="presenty">All Records</button>
            </div>
            <div class="stack" style="gap:8px;">${recentAbsHtml}</div>
          </div>
        </div>

        <div class="grid grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Subject-wise Presenty Breakdown</div>
                <div class="card-subtitle">Black marker indicates ${threshold}% minimum requirement</div>
              </div>
            </div>
            <div class="stack" style="gap:14px;">${subjectRows}</div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Faculty Remarks for ${S.esc(st.name.split(' ')[0])}</div>
                <div class="card-subtitle">Messages from Class Advisor &amp; subject teachers</div>
              </div>
            </div>
            ${S.renderRemarksList(st.id, 3)}
            <div class="mt-3" style="padding:12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px;">
              <strong>Advisor Contact:</strong> ${S.esc(advisor.name)} · ${icon('phone', 'icon-sm')} ${S.esc(advisor.phone)} · ${icon('mail', 'icon-sm')} ${S.esc(advisor.email)}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderPresenty(ctx) {
    const st = window.STORE.getStudent(ctx.studentId);
    const subFilter = ctx.ui.subjectFilter || 'ALL';
    const statFilter = ctx.ui.statusFilter || 'ALL';
    const stats = window.STORE.computeAttendanceStats(st.id, subFilter === 'ALL' ? null : subFilter);

    const sessions = window.STORE.getState().sessions
      .filter((s) => (subFilter === 'ALL' || s.subjectId === subFilter))
      .filter((s) => {
        const r = s.records[st.id];
        return r && (statFilter === 'ALL' || r === statFilter);
      })
      .sort((a, b) => (b.date + b.slotId).localeCompare(a.date + a.slotId));

    const logRows = sessions.slice(0, 45).map((s) => {
      const sub = window.STORE.getSubject(s.subjectId);
      const slot = window.STORE.getSlot(s.slotId);
      return `
        <tr>
          <td><div class="font-semibold">${S.formatDisplayDate(s.date)}</div><div class="text-xs text-muted">${S.esc(s.dayName)}</div></td>
          <td>${S.esc(slot?.label || s.slotId)}</td>
          <td><div class="font-semibold">${S.esc(sub.name)}</div><div class="text-xs text-muted">${S.esc(sub.code)}</div></td>
          <td>${S.statusBadge(s.records[st.id])}</td>
          <td class="text-xs text-muted">${S.esc(s.notes?.[st.id] || '—')}</td>
        </tr>
      `;
    }).join('') || `<tr><td colspan="5" class="text-muted" style="text-align:center;padding:24px;">No attendance records match this filter.</td></tr>`;

    const myLeaves = window.STORE.getState().leaveRequests.filter((l) => l.studentId === st.id);
    const leaveRows = myLeaves.length ? myLeaves.map((l) => `
      <tr>
        <td>${S.formatDisplayDate(l.fromDate)} → ${S.formatDisplayDate(l.toDate)}</td>
        <td>${S.esc(l.reason)}</td>
        <td>${S.esc(l.submittedBy)}</td>
        <td><span class="badge ${l.status === 'Approved' ? 'badge-present' : (l.status === 'Rejected' ? 'badge-absent' : 'badge-late')}">${S.esc(l.status)}</span></td>
        <td class="text-xs text-muted">${S.esc(l.teacherNote || '—')}</td>
      </tr>
    `).join('') : `<tr><td colspan="5" class="text-muted">No leave or absence notes submitted yet.</td></tr>`;

    return `
      <div class="stack">
        <div class="card">
          <div class="row-between" style="flex-wrap:wrap;gap:12px;">
            <div class="row-wrap">
              <div class="field">
                <label>Subject</label>
                <select class="select" data-action="set-subject-filter">
                  <option value="ALL" ${subFilter === 'ALL' ? 'selected' : ''}>All Subjects</option>
                  ${D.SUBJECTS.map((sub) => `<option value="${sub.id}" ${subFilter === sub.id ? 'selected' : ''}>${S.esc(sub.code)} — ${S.esc(sub.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label>Show</label>
                <select class="select" data-action="set-status-filter">
                  <option value="ALL" ${statFilter === 'ALL' ? 'selected' : ''}>All Lectures</option>
                  <option value="A" ${statFilter === 'A' ? 'selected' : ''}>Only Absent</option>
                  <option value="L" ${statFilter === 'L' ? 'selected' : ''}>Only Late</option>
                  <option value="E" ${statFilter === 'E' ? 'selected' : ''}>Only Excused</option>
                  <option value="P" ${statFilter === 'P' ? 'selected' : ''}>Only Present</option>
                </select>
              </div>
            </div>
            <button class="btn btn-primary" data-action="open-leave-modal">${icon('send', 'icon-sm')} Submit Absence Note</button>
          </div>
          <div class="row-wrap mt-3">
            <span class="badge badge-accent">Rate: ${stats.pct}%</span>
            <span class="badge badge-present">Present: ${stats.present}</span>
            <span class="badge badge-late">Late: ${stats.late}</span>
            <span class="badge badge-excused">Excused: ${stats.excused}</span>
            <span class="badge badge-absent">Absent: ${stats.absent}</span>
          </div>
        </div>

        ${S.renderAttendanceCalendar({
          studentId: st.id,
          year: ctx.ui.calYear,
          month: ctx.ui.calMonth,
          selectedDate: ctx.ui.selectedCalDate,
          subjectFilter: subFilter
        })}

        <div class="card">
          <div class="card-header">
            <div class="card-title">Detailed Lecture Attendance Log</div>
            <button class="btn btn-sm" data-action="export-student-csv">${icon('download', 'icon-sm')} Export CSV</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Slot</th><th>Subject</th><th>Status</th><th>Faculty Note</th></tr></thead>
              <tbody>${logRows}</tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-title mb-2">Submitted Leave / Absence Notes</div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Dates</th><th>Reason</th><th>By</th><th>Status</th><th>Advisor Response</th></tr></thead>
              <tbody>${leaveRows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderTimetable(ctx) {
    const st = window.STORE.getStudent(ctx.studentId);
    const viewMode = ctx.ui.ttMode || 'week';
    const dayPick = ctx.ui.ttDay || (D.TEACHING_DAYS.includes(S.getTodayDayName()) ? S.getTodayDayName() : 'Mon');

    return `
      <div class="card">
        <div class="card-header" style="flex-wrap:wrap;align-items:center;">
          <div>
            <div class="card-title">${S.esc(st.name)}'s Weekly Lecture Timetable</div>
            <div class="card-subtitle">College hours: 09:00 AM – 04:00 PM (Mon–Fri) · Half day Saturday (until 12:15 PM)</div>
          </div>
          <div class="row-wrap no-print">
            <div class="tabs">
              <button class="tab-btn ${viewMode === 'week' ? 'active' : ''}" data-action="set-tt-mode" data-mode="week">Weekly Grid</button>
              <button class="tab-btn ${viewMode === 'day' ? 'active' : ''}" data-action="set-tt-mode" data-mode="day">Day View</button>
            </div>
            <button class="btn btn-sm" data-action="print-report">${icon('printer', 'icon-sm')} Print</button>
          </div>
        </div>
        ${viewMode === 'week' ? S.renderTimetableGrid() : `
          <div class="row-wrap mb-3">
            ${D.TEACHING_DAYS.map((d) => `<button class="btn btn-sm ${dayPick === d ? 'btn-primary' : ''}" data-action="set-tt-day" data-day="${d}">${d}${d === S.getTodayDayName() ? ' •' : ''}</button>`).join('')}
          </div>
          ${S.renderDayTimeline({ dayName: dayPick, studentId: st.id })}
        `}
      </div>
    `;
  }

  function renderReports(ctx) {
    const st = window.STORE.getStudent(ctx.studentId);
    const tab = ctx.ui.reportTab || 'reportcard';
    const overall = window.STORE.computeAttendanceStats(st.id);
    const breakdown = window.STORE.getStudentSubjectBreakdown(st.id);
    const threshold = window.STORE.getState().meta.threshold;

    let bodyHtml = '';
    if (tab === 'reportcard') {
      const subRows = breakdown.map(({ subject, stats }) => `
        <tr>
          <td><strong>${S.esc(subject.name)}</strong> <span class="text-xs text-muted">(${S.esc(subject.code)})</span></td>
          <td>${stats.attended} / ${stats.total}</td>
          <td class="text-absent">${stats.absent}</td>
          <td><span class="${stats.pct >= threshold ? 'cell-heat-good' : 'cell-heat-bad'}">${stats.pct}%</span></td>
        </tr>
      `).join('');

      bodyHtml = `
        ${S.reportLetterhead('Parent Progress & Presenty Report Card', `Ward: ${st.name} (${st.rollNo}) · Parent: ${st.parentName}`)}
        <div class="row-between mb-3" style="padding:14px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border);flex-wrap:wrap;gap:12px;">
          <div>
            <div class="text-xs text-muted font-semibold">AGGREGATE PRESENTY</div>
            <div class="font-bold" style="font-size:24px;color:${C.pctColor(overall.pct, threshold)};">${overall.pct}%</div>
            <div class="text-xs text-muted">${overall.attended} attended · ${overall.absent} absent · ${overall.late} late</div>
          </div>
          <div>
            <div class="text-xs text-muted font-semibold">HALL TICKET ELIGIBILITY</div>
            <div class="mt-1">${overall.pct >= threshold ? '<span class="badge badge-present">Eligible (≥ 75%)</span>' : `<span class="badge badge-absent">At Risk — Needs ${overall.needed} more</span>`}</div>
          </div>
          <div>
            <div class="text-xs text-muted font-semibold">FEE ACCOUNT</div>
            <div class="mt-1"><span class="badge ${st.feeStatus === 'Paid' ? 'badge-present' : 'badge-absent'}">${S.esc(st.feeStatus)}</span></div>
          </div>
        </div>
        <div class="font-bold mb-2">Attendance Summary</div>
        <div class="table-wrap mb-3">
          <table class="data-table">
            <thead><tr><th>Subject</th><th>Attended / Total</th><th>Absent</th><th>Presenty %</th></tr></thead>
            <tbody>${subRows}</tbody>
          </table>
        </div>
        <div class="font-bold mb-2">Academic Internal Assessment</div>
        ${S.renderMarksTable(st.id)}
        <div class="font-bold mt-3 mb-2">Faculty Remarks</div>
        ${S.renderRemarksList(st.id)}
      `;
    } else if (tab === 'exams') {
      bodyHtml = `
        ${S.reportLetterhead('End-Semester Examination Schedule', `Ward: ${st.name} (${st.rollNo})`)}
        ${S.renderExamScheduleTable()}
      `;
    } else if (tab === 'fees') {
      bodyHtml = `
        ${S.reportLetterhead('Fee Receipts & Library Statement', `Parent: ${st.parentName} · Ward: ${st.name}`)}
        ${S.renderFeesAndLibrary(st.id)}
      `;
    } else if (tab === 'notices') {
      bodyHtml = `
        <div class="card-title mb-2">College Notices, PTM &amp; Circulars</div>
        ${S.renderNoticesList()}
      `;
    }

    return `
      <div class="stack">
        <div class="tabs no-print">
          <button class="tab-btn ${tab === 'reportcard' ? 'active' : ''}" data-action="set-report-tab" data-tab="reportcard">${icon('file-text', 'icon-sm')} Progress Report Card</button>
          <button class="tab-btn ${tab === 'exams' ? 'active' : ''}" data-action="set-report-tab" data-tab="exams">${icon('calendar', 'icon-sm')} Exam Schedule</button>
          <button class="tab-btn ${tab === 'fees' ? 'active' : ''}" data-action="set-report-tab" data-tab="fees">${icon('credit-card', 'icon-sm')} Fees &amp; Library</button>
          <button class="tab-btn ${tab === 'notices' ? 'active' : ''}" data-action="set-report-tab" data-tab="notices">${icon('bell', 'icon-sm')} Notices</button>
        </div>
        <div class="card">${bodyHtml}</div>
      </div>
    `;
  }

  window.PARENT_VIEWS = {
    dashboard: renderDashboard,
    presenty: renderPresenty,
    timetable: renderTimetable,
    reports: renderReports
  };
})();
