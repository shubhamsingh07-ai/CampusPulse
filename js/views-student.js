/* ==========================================================================
   Student Portal Views
   1. Overview Dashboard
   2. My Presenty (Calendar, Subject Filter, What-If Calculator, Leave Apply)
   3. Lecture Timetable (Weekly Grid + Day View)
   4. College Reports (Attendance Summary, Marks/SGPA, Exams, Fees/Library, Notices)
   ========================================================================== */
(function () {
  const S = window.SHARED;
  const D = window.CAMPUS_DATA;
  const C = window.CHARTS;

  function renderDashboard(ctx) {
    const st = window.STORE.getStudent(ctx.studentId);
    const stats = window.STORE.computeAttendanceStats(st.id);
    const breakdown = window.STORE.getStudentSubjectBreakdown(st.id);
    const trend = window.STORE.getWeeklyTrend(st.id);
    const marks = window.STORE.getStudentMarksSummary(st.id);
    const threshold = window.STORE.getState().meta.threshold;
    const todayDay = S.getTodayDayName();
    const todayCount = Object.keys(D.TIMETABLE[todayDay] || {}).length;

    const alertHtml = stats.pct < threshold ? `
      <div class="alert alert-danger">
        ${icon('alert-triangle')}
        <div class="alert-body">
          <div class="alert-title">Presenty Below Minimum ${threshold}% Requirement</div>
          You are currently at <strong>${stats.pct}%</strong>. Attend the next <strong>${stats.needed} consecutive lecture(s)</strong> without absence to restore exam hall-ticket eligibility.
        </div>
        <button class="btn btn-sm btn-danger" data-action="nav" data-page="presenty">View Details</button>
      </div>
    ` : '';

    const subjectCards = breakdown.map(({ subject, stats: sb }) => {
      const col = C.pctColor(sb.pct, threshold);
      const hint = sb.pct < threshold
        ? `<span class="text-absent font-semibold">Attend next ${sb.needed}</span>`
        : `<span class="text-present font-semibold">Safe bunks: ${sb.safeBunks}</span>`;
      return `
        <div class="subject-card" data-action="filter-subject-go" data-subject="${subject.id}">
          <div class="row-between">
            <div class="row" style="gap:8px;min-width:0;">
              <span class="subject-dot" style="background:${subject.color};"></span>
              <div style="min-width:0;">
                <div class="font-bold text-sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${S.esc(subject.short)}</div>
                <div class="text-xs text-muted">${S.esc(subject.code)}</div>
              </div>
            </div>
            <strong style="font-size:16px;color:${col};">${sb.pct}%</strong>
          </div>
          <div class="progress-track mt-2">
            <div class="progress-fill" style="width:${Math.min(100, sb.pct)}%;background:${col};"></div>
            <div class="progress-threshold" style="left:${threshold}%;" title="${threshold}% min"></div>
          </div>
          <div class="row-between mt-2 text-xs text-muted">
            <span>${sb.attended}/${sb.total} classes</span>
            ${hint}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="stack">
        ${alertHtml}

        <div class="hero-banner">
          <div class="row" style="gap:16px;">
            ${C.donutRing(stats.pct, { size: 96, stroke: 9, label: 'Presenty', threshold })}
            <div>
              <div class="row-wrap" style="gap:8px;">
                <h2>Welcome back, ${S.esc(st.name.split(' ')[0])}</h2>
                ${S.standingBadge(stats.pct, threshold)}
              </div>
              <div class="text-sm text-secondary mt-1">Roll No: <strong>${S.esc(st.rollNo)}</strong> · ${S.esc(window.STORE.getState().meta.program)} · ${S.esc(window.STORE.getState().meta.semester)}</div>
              <div class="text-xs text-muted mt-1">
                ${stats.pct >= threshold
                  ? `You can safely miss up to <strong>${stats.safeBunks}</strong> upcoming lecture(s) while staying above ${threshold}%.`
                  : `Attend the next <strong>${stats.needed}</strong> lecture(s) consecutively to cross ${threshold}%.`}
              </div>
            </div>
          </div>
          <div class="row-wrap">
            <button class="btn" data-action="nav" data-page="timetable">${icon('calendar', 'icon-sm')} Timetable</button>
            <button class="btn btn-primary" data-action="open-leave-modal">${icon('plus', 'icon-sm')} Apply Leave</button>
          </div>
        </div>

        <div class="grid grid-4">
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Attended / Total</div>
              <div class="kpi-value">${stats.attended}<span class="text-muted" style="font-size:16px;">/${stats.total}</span></div>
              <div class="kpi-meta">${stats.late} late · ${stats.excused} excused</div>
            </div>
            <div class="kpi-icon-box">${icon('check-square')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Total Absences</div>
              <div class="kpi-value ${stats.absent > 10 ? 'text-absent' : ''}">${stats.absent}</div>
              <div class="kpi-meta">Missed lectures</div>
            </div>
            <div class="kpi-icon-box">${icon('x-circle')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Today's Lectures</div>
              <div class="kpi-value">${todayCount}</div>
              <div class="kpi-meta">${todayDay} · ${S.formatDisplayDate(S.getTodayStr())}</div>
            </div>
            <div class="kpi-icon-box">${icon('clock')}</div>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Projected SGPA</div>
              <div class="kpi-value">${marks.sgpa}</div>
              <div class="kpi-meta">Internal avg: ${marks.pct}%</div>
            </div>
            <div class="kpi-icon-box">${icon('award')}</div>
          </div>
        </div>

        <div class="grid grid-asymmetric">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Today's Lecture Schedule</div>
                <div class="card-subtitle">${todayDay}, ${S.formatDisplayDate(S.getTodayStr())} — Live attendance status</div>
              </div>
              <button class="btn btn-sm" data-action="nav" data-page="timetable">Full Week</button>
            </div>
            ${S.renderDayTimeline({ dayName: todayDay, studentId: st.id })}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Weekly Presenty Trend</div>
                <div class="card-subtitle">Last 6 weeks vs ${threshold}% minimum</div>
              </div>
            </div>
            ${C.trendChart(trend, { height: 215, threshold })}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Subject-wise Presenty</div>
              <div class="card-subtitle">Click any subject card to view its session history</div>
            </div>
            <button class="btn btn-sm" data-action="nav" data-page="presenty">Open Attendance Log</button>
          </div>
          <div class="grid grid-3">${subjectCards}</div>
        </div>

        <div class="grid grid-2">
          <div class="card">
            <div class="card-header">
              <div class="card-title">Recent Notices</div>
              <button class="btn btn-sm" data-action="open-reports-tab" data-tab="notices">View All</button>
            </div>
            ${S.renderNoticesList(2)}
          </div>
          <div class="card">
            <div class="card-header">
              <div class="card-title">Faculty Remarks</div>
              <span class="badge badge-neutral">Advisor Notes</span>
            </div>
            ${S.renderRemarksList(st.id, 3)}
          </div>
        </div>
      </div>
    `;
  }

  function renderPresenty(ctx) {
    const st = window.STORE.getStudent(ctx.studentId);
    const threshold = window.STORE.getState().meta.threshold;
    const subFilter = ctx.ui.subjectFilter || 'ALL';
    const statFilter = ctx.ui.statusFilter || 'ALL';
    const stats = window.STORE.computeAttendanceStats(st.id, subFilter === 'ALL' ? null : subFilter);

    // Calculator state
    const calcMiss = Number(ctx.ui.calcMiss || 0);
    const calcAttend = Number(ctx.ui.calcAttend || 0);
    const simTotal = stats.total + calcMiss + calcAttend;
    const simAtt = stats.attended + calcAttend;
    const simPct = simTotal ? Math.round((simAtt / simTotal) * 1000) / 10 : 0;

    // Filter sessions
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
      const teacher = window.STORE.getTeacher(s.teacherId);
      return `
        <tr>
          <td>
            <div class="font-semibold">${S.formatDisplayDate(s.date)}</div>
            <div class="text-xs text-muted">${S.esc(s.dayName)}</div>
          </td>
          <td>${S.esc(slot?.label || s.slotId)}</td>
          <td>
            <div class="row" style="gap:7px;">
              <span class="subject-dot" style="background:${sub.color};"></span>
              <div>
                <div class="font-semibold">${S.esc(sub.name)}</div>
                <div class="text-xs text-muted">${S.esc(sub.code)} · ${S.esc(s.type)}</div>
              </div>
            </div>
          </td>
          <td>${S.esc(teacher?.name || '')}</td>
          <td>${S.statusBadge(s.records[st.id])}</td>
          <td class="text-xs text-muted">${S.esc(s.notes?.[st.id] || '—')}</td>
        </tr>
      `;
    }).join('') || `<tr><td colspan="6" class="text-muted" style="text-align:center;padding:24px;">No records match this filter.</td></tr>`;

    // My Leave Requests
    const myLeaves = window.STORE.getState().leaveRequests.filter((l) => l.studentId === st.id);
    const leaveRows = myLeaves.length ? myLeaves.map((l) => `
      <tr>
        <td>${S.formatDisplayDate(l.fromDate)} → ${S.formatDisplayDate(l.toDate)}</td>
        <td>${S.esc(l.reason)}</td>
        <td>${S.esc(l.submittedBy)}</td>
        <td><span class="badge ${l.status === 'Approved' ? 'badge-present' : (l.status === 'Rejected' ? 'badge-absent' : 'badge-late')}">${S.esc(l.status)}</span></td>
        <td class="text-xs text-muted">${S.esc(l.teacherNote || '—')}</td>
      </tr>
    `).join('') : `<tr><td colspan="5" class="text-muted">No leave applications submitted yet.</td></tr>`;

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
                <label>Status</label>
                <select class="select" data-action="set-status-filter">
                  <option value="ALL" ${statFilter === 'ALL' ? 'selected' : ''}>All Statuses</option>
                  <option value="P" ${statFilter === 'P' ? 'selected' : ''}>Present</option>
                  <option value="A" ${statFilter === 'A' ? 'selected' : ''}>Absent</option>
                  <option value="L" ${statFilter === 'L' ? 'selected' : ''}>Late</option>
                  <option value="E" ${statFilter === 'E' ? 'selected' : ''}>Excused</option>
                </select>
              </div>
            </div>
            <div class="row-wrap">
              <button class="btn" data-action="export-student-csv">${icon('download', 'icon-sm')} Export CSV</button>
              <button class="btn btn-primary" data-action="open-leave-modal">${icon('plus', 'icon-sm')} Apply Leave</button>
            </div>
          </div>

          <div class="grid grid-4 mt-3">
            <div style="padding:12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);">
              <div class="text-xs text-muted font-semibold">PRESENTY RATE</div>
              <div class="font-bold" style="font-size:22px;color:${C.pctColor(stats.pct, threshold)};">${stats.pct}%</div>
            </div>
            <div style="padding:12px;border-radius:10px;background:var(--present-bg);border:1px solid var(--present-border);">
              <div class="text-xs text-present font-semibold">PRESENT / LATE / EXCUSED</div>
              <div class="font-bold text-present" style="font-size:22px;">${stats.present} / ${stats.late} / ${stats.excused}</div>
            </div>
            <div style="padding:12px;border-radius:10px;background:var(--absent-bg);border:1px solid var(--absent-border);">
              <div class="text-xs text-absent font-semibold">ABSENT</div>
              <div class="font-bold text-absent" style="font-size:22px;">${stats.absent}</div>
            </div>
            <div style="padding:12px;border-radius:10px;background:var(--accent-soft);border:1px solid var(--accent-border);">
              <div class="text-xs text-accent font-semibold">${stats.pct < threshold ? 'NEEDED FOR 75%' : 'SAFE BUNKS'}</div>
              <div class="font-bold text-accent" style="font-size:22px;">${stats.pct < threshold ? stats.needed : stats.safeBunks} lecture(s)</div>
            </div>
          </div>
        </div>

        <div class="grid grid-asymmetric">
          ${S.renderAttendanceCalendar({
            studentId: st.id,
            year: ctx.ui.calYear,
            month: ctx.ui.calMonth,
            selectedDate: ctx.ui.selectedCalDate,
            subjectFilter: subFilter
          })}

          <div class="calc-box">
            <div class="row" style="gap:8px;">
              ${icon('calculator', 'text-accent')}
              <h3>What-If Presenty Calculator</h3>
            </div>
            <p class="text-sm text-secondary mt-1">Simulate future classes for <strong>${subFilter === 'ALL' ? 'Overall Aggregate' : S.esc(window.STORE.getSubject(subFilter).short)}</strong>:</p>

            <div class="mt-3 field">
              <div class="row-between">
                <label>Upcoming classes I will <strong>attend</strong></label>
                <span class="badge badge-present">+${calcAttend}</span>
              </div>
              <input class="range-input" type="range" min="0" max="20" value="${calcAttend}" data-action="calc-attend" />
            </div>

            <div class="mt-2 field">
              <div class="row-between">
                <label>Upcoming classes I might <strong>miss</strong></label>
                <span class="badge badge-absent">${calcMiss}</span>
              </div>
              <input class="range-input" type="range" min="0" max="20" value="${calcMiss}" data-action="calc-miss" />
            </div>

            <div class="row-between mt-3" style="padding:14px;border-radius:12px;background:var(--bg-surface);border:1px solid var(--border);">
              <div>
                <div class="text-xs text-muted font-semibold">PROJECTED PRESENTY</div>
                <div class="font-bold" style="font-size:28px;color:${C.pctColor(simPct, threshold)};">${simPct}%</div>
                <div class="text-xs text-muted">${simAtt} / ${simTotal} lectures</div>
              </div>
              ${S.standingBadge(simPct, threshold)}
            </div>
          </div>
        </div>

<<<<<<< HEAD
        ${window.SMART_VIEWS ? window.SMART_VIEWS.renderStudentAbsentDatesCard(st.id) : ''}

=======
>>>>>>> origin/main
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Lecture Attendance Log</div>
              <div class="card-subtitle">Showing latest ${Math.min(45, sessions.length)} of ${sessions.length} filtered sessions</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Time Slot</th><th>Subject</th><th>Faculty</th><th>Status</th><th>Remarks</th></tr></thead>
              <tbody>${logRows}</tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">My Leave Requests</div>
              <div class="card-subtitle">Requests are reviewed directly by Class Teacher ${S.esc(window.STORE.getClassTeacher().name)}</div>
            </div>
            <button class="btn btn-sm btn-primary" data-action="open-leave-modal">${icon('plus', 'icon-sm')} New Request</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Dates</th><th>Reason</th><th>Submitted By</th><th>Status</th><th>Teacher Note</th></tr></thead>
              <tbody>${leaveRows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderTimetable(ctx) {
    const viewMode = ctx.ui.ttMode || 'week';
    const dayPick = ctx.ui.ttDay || (D.TEACHING_DAYS.includes(S.getTodayDayName()) ? S.getTodayDayName() : 'Mon');

    return `
      <div class="stack">
        <div class="card">
          <div class="card-header" style="align-items:center;flex-wrap:wrap;">
            <div>
              <div class="card-title">Semester V · Division A — Lecture Timetable</div>
              <div class="card-subtitle">Academic Year ${S.esc(window.STORE.getState().meta.academicYear)} · All rooms in Block A &amp; B</div>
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
            ${S.renderDayTimeline({ dayName: dayPick, studentId: ctx.studentId })}
          `}
        </div>

        <div class="card">
          <div class="card-title mb-2">Subject &amp; Faculty Directory</div>
          <div class="grid grid-3">
            ${D.SUBJECTS.map((sub) => {
              const t = window.STORE.getTeacher(sub.teacherId);
              return `
                <div style="padding:12px 14px;border-radius:10px;border:1px solid var(--border);border-left:4px solid ${sub.color};background:var(--bg-subtle);">
                  <div class="font-bold text-sm">${S.esc(sub.name)}</div>
                  <div class="text-xs text-muted">${S.esc(sub.code)} · ${sub.credits} credits · Default: ${S.esc(sub.room)}</div>
                  <div class="text-xs mt-1 font-semibold">${S.esc(t.name)}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderReports(ctx) {
    const st = window.STORE.getStudent(ctx.studentId);
    const tab = ctx.ui.reportTab || 'attendance';
    const breakdown = window.STORE.getStudentSubjectBreakdown(st.id);
    const overall = window.STORE.computeAttendanceStats(st.id);
    const threshold = window.STORE.getState().meta.threshold;

    let bodyHtml = '';
    if (tab === 'attendance') {
      const rows = breakdown.map(({ subject, teacher, stats }) => `
        <tr>
          <td><div class="font-semibold">${S.esc(subject.name)}</div><div class="text-xs text-muted">${S.esc(subject.code)}</div></td>
          <td>${S.esc(teacher.name)}</td>
          <td>${stats.total}</td>
          <td>${stats.present}</td>
          <td>${stats.late}</td>
          <td>${stats.excused}</td>
          <td class="text-absent font-semibold">${stats.absent}</td>
          <td><span class="${stats.pct >= threshold ? 'cell-heat-good' : 'cell-heat-bad'}">${stats.pct}%</span></td>
        </tr>
      `).join('');
      bodyHtml = `
        ${S.reportLetterhead('Student Attendance Summary Report', `${st.name} (${st.rollNo}) · Parent: ${st.parentName}`)}
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Subject</th><th>Faculty</th><th>Total</th><th>P</th><th>L</th><th>E</th><th>A</th><th>Presenty %</th></tr></thead>
            <tbody>
              ${rows}
              <tr style="background:var(--bg-subtle);font-weight:700;">
                <td colspan="2">Overall Aggregate</td>
                <td>${overall.total}</td><td>${overall.present}</td><td>${overall.late}</td><td>${overall.excused}</td>
                <td class="text-absent">${overall.absent}</td>
                <td><span class="${overall.pct >= threshold ? 'cell-heat-good' : 'cell-heat-bad'}">${overall.pct}%</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="mt-3 no-print">
          <button class="btn btn-sm" data-action="export-student-summary-csv">${icon('download', 'icon-sm')} Download CSV</button>
        </div>
      `;
    } else if (tab === 'marks') {
      bodyHtml = `
        ${S.reportLetterhead('Internal Assessment & SGPA Report', `${st.name} (${st.rollNo})`)}
        ${S.renderMarksTable(st.id)}
      `;
    } else if (tab === 'exams') {
      bodyHtml = `
        ${S.reportLetterhead('End-Semester Examination Timetable', 'Carry Hall Ticket & College ID Card to the Examination Hall')}
        ${S.renderExamScheduleTable()}
      `;
    } else if (tab === 'fees') {
      bodyHtml = `
        ${S.reportLetterhead('Fee Receipts & Library Account Report', `${st.name} (${st.rollNo})`)}
        ${S.renderFeesAndLibrary(st.id)}
      `;
    } else if (tab === 'notices') {
      bodyHtml = `
        <div class="card-title mb-2">Official College Circulars &amp; Notices</div>
        ${S.renderNoticesList()}
      `;
    }

    return `
      <div class="stack">
        <div class="tabs no-print">
          <button class="tab-btn ${tab === 'attendance' ? 'active' : ''}" data-action="set-report-tab" data-tab="attendance">${icon('check-square', 'icon-sm')} Attendance Summary</button>
          <button class="tab-btn ${tab === 'marks' ? 'active' : ''}" data-action="set-report-tab" data-tab="marks">${icon('award', 'icon-sm')} Marks &amp; SGPA</button>
          <button class="tab-btn ${tab === 'exams' ? 'active' : ''}" data-action="set-report-tab" data-tab="exams">${icon('calendar', 'icon-sm')} Exam Schedule</button>
          <button class="tab-btn ${tab === 'fees' ? 'active' : ''}" data-action="set-report-tab" data-tab="fees">${icon('credit-card', 'icon-sm')} Fees &amp; Library</button>
          <button class="tab-btn ${tab === 'notices' ? 'active' : ''}" data-action="set-report-tab" data-tab="notices">${icon('bell', 'icon-sm')} Notices</button>
        </div>
        <div class="card">${bodyHtml}</div>
      </div>
    `;
  }

  window.STUDENT_VIEWS = {
    dashboard: renderDashboard,
    presenty: renderPresenty,
    timetable: renderTimetable,
    reports: renderReports
  };
})();
