/* ==========================================================================
   Shared View Helpers & Reusable Components
   Used across Student, Teacher, and Parent portals.
   ========================================================================== */
(function () {
  const D = window.CAMPUS_DATA;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function statusMeta(code) {
    switch (code) {
      case 'P': return { label: 'Present', short: 'P', cls: 'badge-present' };
      case 'A': return { label: 'Absent', short: 'A', cls: 'badge-absent' };
      case 'L': return { label: 'Late', short: 'L', cls: 'badge-late' };
      case 'E': return { label: 'Excused', short: 'E', cls: 'badge-excused' };
      default: return { label: 'Not Marked', short: '—', cls: 'badge-neutral' };
    }
  }

  function statusBadge(code) {
    const m = statusMeta(code);
    return `<span class="badge ${m.cls}">${m.label}</span>`;
  }

  function standingBadge(pct, threshold = 75) {
    if (pct >= threshold + 7) return `<span class="badge badge-present">On Track</span>`;
    if (pct >= threshold) return `<span class="badge badge-info">Satisfactory</span>`;
    if (pct >= threshold - 7) return `<span class="badge badge-late">Borderline &lt; ${threshold}%</span>`;
    return `<span class="badge badge-absent">Critical Defaulter</span>`;
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d)) return esc(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function getTodayDayName() {
    return D.DAY_NAMES[new Date().getDay()];
  }

  function getTodayStr() {
    return D.fmtDate(new Date());
  }

  function exportCSV(filename, headers, rows) {
    const escapeCell = (v) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [headers.map(escapeCell).join(',')]
      .concat(rows.map((r) => r.map(escapeCell).join(',')))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function reportLetterhead(title, subtitle) {
    const meta = window.STORE.getState().meta;
    return `
      <div class="report-letterhead">
        <div>
          <div style="font-family:var(--font-display);font-weight:800;font-size:18px;letter-spacing:-0.02em;">${esc(meta.collegeName)}</div>
          <div class="text-sm text-muted">${esc(meta.program)} · ${esc(meta.semester)} · AY ${esc(meta.academicYear)}</div>
          <div style="margin-top:8px;font-weight:700;font-size:15px;color:var(--accent-text);">${esc(title)}</div>
          ${subtitle ? `<div class="text-xs text-muted">${esc(subtitle)}</div>` : ''}
        </div>
        <div style="text-align:right;" class="text-xs text-muted">
          <div><strong>Generated:</strong> ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
          <div><strong>Min. Required Presenty:</strong> ${meta.threshold}%</div>
<<<<<<< HEAD
          <div>Developed by <strong>Shubham Narendrabahadur Singh</strong></div>
=======
>>>>>>> origin/main
          <div class="no-print mt-1">
            <button class="btn btn-sm" data-action="print-report">${icon('printer', 'icon-sm')} Print Report</button>
          </div>
        </div>
      </div>
    `;
  }

  // Banner shown whenever HOD has set a special timing override for today (e.g. 12:30 - 18:00)
  function renderActiveOverrideBanner(dateStr = null) {
    const useDate = dateStr || getTodayStr();
    const ov = window.STORE.getOverrideForDate(useDate);
    if (!ov) return '';
    return `
      <div class="alert alert-warning mb-3">
        ${icon('clock')}
        <div class="alert-body">
          <div class="alert-title">Special College Timing Active: ${esc(ov.label)} (${esc(window.STORE.format12h(ov.collegeStart))} – ${esc(window.STORE.format12h(ov.collegeEnd))})</div>
          Set by HOD for <strong>${formatDisplayDate(ov.fromDate)}</strong>${ov.toDate !== ov.fromDate ? ` to <strong>${formatDisplayDate(ov.toDate)}</strong>` : ' (Today)'}. Lectures, breaks, and practicals below reflect this schedule.
        </div>
      </div>
    `;
  }

  // Reusable Weekly Timetable Grid (supports highlighting a teacher's own classes & HOD edit mode)
  function renderTimetableGrid({ highlightTeacherId = null, onlyMine = false, editable = false } = {}) {
    const todayName = getTodayDayName();
    const slots = window.STORE.getRegularSlots();
    const timetable = window.STORE.getRegularTimetable();
    const hours = window.STORE.getState().collegeHours || { start: '09:00', end: '16:00', label: 'Regular Shift' };
    const headCols = D.TEACHING_DAYS.map((day) => `
      <th class="${day === todayName ? 'today-col' : ''}">${day}${day === todayName ? ' <span class="badge badge-accent" style="padding:1px 6px;font-size:10px;margin-left:3px;">Today</span>' : ''}</th>
    `).join('');

    const rows = slots.map((slot) => {
      if (slot.isBreak) {
        return `
          <tr>
            <td class="time-col">
              <div>${esc(slot.start)} – ${esc(slot.end)}</div>
              ${editable ? `<button class="btn btn-sm mt-1" style="padding:2px 6px;font-size:10px;" data-action="hod-edit-slot" data-slot="${slot.id}">Edit</button>` : ''}
            </td>
            <td colspan="6" class="tt-cell lunch">${esc(slot.breakLabel || 'Lunch Break & Campus Recess')}</td>
          </tr>
        `;
      }
      const cells = D.TEACHING_DAYS.map((day) => {
        const entry = (timetable[day] || {})[slot.id];
        const editAttrs = editable ? `style="cursor:pointer;" data-action="hod-edit-cell" data-day="${day}" data-slot="${slot.id}" title="Click to edit lecture / practical / break"` : '';
        if (!entry) {
          return `<td class="tt-cell empty" ${editAttrs}>${editable ? '+ Assign' : 'Free'}</td>`;
        }
        const sub = window.STORE.getSubject(entry.subjectId);
        const teacher = window.STORE.getTeacher(sub.teacherId);
        const isMine = highlightTeacherId && sub.teacherId === highlightTeacherId;
        if (onlyMine && highlightTeacherId && !isMine) {
          return `<td class="tt-cell empty">—</td>`;
        }
        return `
          <td class="tt-cell ${isMine ? 'mine' : ''}" style="border-left-color:${sub.color};${editable ? 'cursor:pointer;' : ''}" ${editable ? `data-action="hod-edit-cell" data-day="${day}" data-slot="${slot.id}" title="Click to edit"` : ''}>
            <div class="tt-code">
              <span style="color:${sub.color};">${esc(sub.code)}</span>
              <span class="badge ${entry.type === 'Practical' || entry.type === 'Lab' ? 'badge-info' : 'badge-neutral'}" style="padding:1px 5px;font-size:9.5px;">${esc(entry.type)}</span>
            </div>
            <div class="tt-name">${esc(sub.short)} · ${esc(sub.name)}</div>
            <div class="tt-meta">
              <span>${esc(entry.room)}</span>
              <span>${esc(teacher ? teacher.name.replace('Prof. ', '') : 'TBD')}</span>
            </div>
          </td>
        `;
      }).join('');
      return `<tr><td class="time-col"><div>${esc(slot.start)} – ${esc(slot.end)}</div>${editable ? `<button class="btn btn-sm mt-1" style="padding:2px 6px;font-size:10px;" data-action="hod-edit-slot" data-slot="${slot.id}">Edit</button>` : ''}</td>${cells}</tr>`;
    }).join('');

    return `
      ${!editable ? renderActiveOverrideBanner() : ''}
      <div class="text-xs text-muted mb-2">Regular College Hours: <strong>${esc(window.STORE.format12h(hours.start))} – ${esc(window.STORE.format12h(hours.end))}</strong> (${esc(hours.label)})</div>
      <div class="timetable-grid-wrap">
        <table class="timetable-grid">
          <thead>
            <tr>
              <th style="width:118px;">Time</th>
              ${headCols}
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  // Reusable Day Timeline (automatically applies HOD special timing override if active for that date!)
  function renderDayTimeline({ dayName, studentId = null, teacherId = null, dateStr = null }) {
    const useDate = dateStr || getTodayStr();
    const eff = window.STORE.getEffectiveSchedule(useDate, dayName);
    const sched = eff.daySchedule || {};
    const slots = eff.slots || [];

    if (slots.length === 0 || Object.keys(sched).length === 0) {
      return `
        ${eff.isOverride ? renderActiveOverrideBanner(useDate) : ''}
        <div class="empty-state">
          ${icon('calendar', 'icon-lg')}
          <h4>No Lectures Scheduled</h4>
          <p class="text-sm mt-1">${dayName === 'Sun' && !eff.isOverride ? 'Sunday is a weekly college holiday.' : 'No classes found for this day.'}</p>
        </div>
      `;
    }

    const nowHM = new Date().toTimeString().slice(0, 5);
    const isToday = dayName === getTodayDayName() && useDate === getTodayStr();

    const items = slots.map((slot) => {
      if (slot.isBreak) {
        return `
          <div class="timeline-item" style="border-left-color:#94A3B8;background:var(--bg-muted);padding:9px 14px;">
            <div class="timeline-time">${esc(slot.start)} – ${esc(slot.end)}</div>
            <div class="timeline-body">
              <div class="timeline-title text-muted" style="font-size:12.5px;text-transform:uppercase;letter-spacing:0.06em;">${esc(slot.breakLabel || 'Break / Recess')}</div>
            </div>
            <span class="badge badge-neutral">Break</span>
          </div>
        `;
      }
      const entry = sched[slot.id];
      if (!entry || !entry.subjectId) return '';
      const sub = window.STORE.getSubject(entry.subjectId);
      const teacher = window.STORE.getTeacher(sub.teacherId);
      const sess = window.STORE.getSession(useDate, slot.id);
      const isActiveNow = isToday && nowHM >= slot.start && nowHM <= slot.end;

      let rightHtml = `<span class="badge badge-neutral">${esc(entry.type)}</span>`;
      if (studentId) {
        if (sess && sess.records[studentId]) {
          rightHtml = statusBadge(sess.records[studentId]);
        } else {
          rightHtml = `<span class="badge badge-neutral">${esc(entry.type)}</span>`;
        }
      } else if (teacherId) {
        const isMine = sub.teacherId === teacherId;
        if (sess) {
          const recVals = Object.values(sess.records);
          const presCount = recVals.filter((v) => window.STORE.isAttended(v)).length;
          rightHtml = `
            <div class="row">
              <span class="badge badge-present">${presCount}/${recVals.length} marked</span>
              ${isMine ? `<button class="btn btn-sm" data-action="open-rollcall" data-date="${useDate}" data-slot="${slot.id}">Edit</button>` : ''}
            </div>
          `;
        } else if (isMine) {
          rightHtml = `<button class="btn btn-sm btn-primary" data-action="open-rollcall" data-date="${useDate}" data-slot="${slot.id}">${icon('check-square', 'icon-sm')} Take Presenty</button>`;
        } else {
          rightHtml = `<span class="badge badge-neutral">${esc(teacher ? teacher.name.replace('Prof. ', '') : 'Faculty')}</span>`;
        }
      }

      return `
        <div class="timeline-item ${isActiveNow ? 'active-slot' : ''}" style="border-left-color:${sub.color};">
          <div class="timeline-time">
            <div>${esc(slot.start)} – ${esc(slot.end)}</div>
            ${isActiveNow ? '<span class="badge badge-accent mt-1" style="font-size:10px;padding:1px 6px;">Now</span>' : ''}
          </div>
          <div class="timeline-body">
            <div class="timeline-title">${esc(sub.name)}</div>
            <div class="timeline-meta">${esc(sub.code)} · ${esc(entry.type)} · ${esc(entry.room)} · ${esc(teacher ? teacher.name : 'TBD')}</div>
          </div>
          ${rightHtml}
        </div>
      `;
    }).filter(Boolean).join('');

    return `${eff.isOverride ? renderActiveOverrideBanner(useDate) : ''}<div class="timeline">${items}</div>`;
  }

  // Interactive Monthly Attendance Calendar
  function renderAttendanceCalendar({ studentId, year, month, selectedDate, subjectFilter = 'ALL' }) {
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = first.getDay(); // 0=Sun
    const monthLabel = first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const todayStr = getTodayStr();
    const sessions = window.STORE.getState().sessions;

    // Map dateStr -> statuses[]
    const dayMap = {};
    sessions.forEach((sess) => {
      if (subjectFilter !== 'ALL' && sess.subjectId !== subjectFilter) return;
      const r = sess.records[studentId];
      if (!r) return;
      if (!dayMap[sess.date]) dayMap[sess.date] = [];
      dayMap[sess.date].push({ code: r, slotId: sess.slotId, subjectId: sess.subjectId, note: sess.notes?.[studentId] || '' });
    });

    const heads = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      .map((d) => `<div class="cal-head">${d}</div>`).join('');

    let cells = '';
    for (let i = 0; i < startOffset; i++) {
      cells += `<div class="cal-day cal-empty"></div>`;
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const dateStr = D.fmtDate(d);
      const isSun = d.getDay() === 0;
      const isFuture = dateStr > todayStr;
      const isToday = dateStr === todayStr;
      const isSel = dateStr === selectedDate;
      const list = dayMap[dateStr] || [];
      const dots = list.map((x) => `<span class="cal-dot ${x.code}" title="${statusMeta(x.code).label}"></span>`).join('');
      const hasAbs = list.some((x) => x.code === 'A');
      const cls = ['cal-day'];
      if (isSun) cls.push('cal-sunday');
      else if (isFuture && !list.length) cls.push('cal-future');
      if (isToday) cls.push('cal-today');
      if (isSel) cls.push('cal-selected');

      cells += `
        <button type="button" class="${cls.join(' ')}" ${isSun ? 'disabled' : `data-action="select-cal-date" data-date="${dateStr}"`}
          style="${hasAbs && !isSel ? 'border-color:var(--absent-border);' : ''}">
          <div class="row-between" style="width:100%;">
            <span class="cal-num">${day}</span>
            ${list.length ? `<span class="text-xs text-muted">${list.filter((x) => x.code !== 'A').length}/${list.length}</span>` : ''}
          </div>
          <div class="cal-dots">${dots || (isSun ? '<span class="text-xs">Off</span>' : '')}</div>
        </button>
      `;
    }

    // Selected day breakdown card
    let dayDetailHtml = '';
    if (selectedDate) {
      const dayList = dayMap[selectedDate] || [];
      const listRows = dayList.length
        ? dayList.sort((a, b) => a.slotId.localeCompare(b.slotId)).map((item) => {
            const sub = window.STORE.getSubject(item.subjectId);
            const slot = window.STORE.getSlot(item.slotId);
            return `
              <div class="row-between" style="padding:9px 12px;border-radius:9px;background:var(--bg-subtle);border:1px solid var(--border);">
                <div>
                  <div class="font-semibold text-sm">${esc(sub.name)} <span class="text-muted">(${esc(sub.code)})</span></div>
                  <div class="text-xs text-muted">${esc(slot?.label || item.slotId)}${item.note ? ` · Note: ${esc(item.note)}` : ''}</div>
                </div>
                ${statusBadge(item.code)}
              </div>
            `;
          }).join('')
        : `<p class="text-sm text-muted">No attendance records logged for this date.</p>`;

      dayDetailHtml = `
        <div class="mt-3" style="padding-top:14px;border-top:1px solid var(--border);">
          <div class="row-between mb-2">
            <div class="font-bold text-sm">Lectures on ${formatDisplayDate(selectedDate)}</div>
            <span class="text-xs text-muted">${dayList.length} session(s)</span>
          </div>
          <div class="stack" style="gap:8px;">${listRows}</div>
        </div>
      `;
    }

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Monthly Presenty Calendar</div>
            <div class="card-subtitle">Click any date to inspect lecture-wise status</div>
          </div>
          <div class="row">
            <button class="btn btn-icon btn-sm" data-action="cal-prev" aria-label="Previous month">${icon('chevron-left', 'icon-sm')}</button>
            <strong style="min-width:128px;text-align:center;font-size:13.5px;">${monthLabel}</strong>
            <button class="btn btn-icon btn-sm" data-action="cal-next" aria-label="Next month">${icon('chevron-right', 'icon-sm')}</button>
          </div>
        </div>
        <div class="calendar-grid">${heads}${cells}</div>
        <div class="row-wrap mt-2 text-xs text-muted">
          <span class="row" style="gap:5px;"><span class="cal-dot P"></span> Present</span>
          <span class="row" style="gap:5px;"><span class="cal-dot A"></span> Absent</span>
          <span class="row" style="gap:5px;"><span class="cal-dot L"></span> Late</span>
          <span class="row" style="gap:5px;"><span class="cal-dot E"></span> Excused</span>
        </div>
        ${dayDetailHtml}
      </div>
    `;
  }

  function renderMarksTable(studentId) {
    const summary = window.STORE.getStudentMarksSummary(studentId);
    const rowsHtml = summary.rows.map((r) => `
      <tr>
        <td>
          <div class="font-semibold">${esc(r.subject.name)}</div>
          <div class="text-xs text-muted">${esc(r.subject.code)} · ${r.subject.credits} credits</div>
        </td>
        <td>${r.ut1} / 20</td>
        <td>${r.ut2} / 20</td>
        <td>${r.mid} / 30</td>
        <td>${r.lab} / 30</td>
        <td class="font-bold">${r.total} / 100</td>
        <td><span class="badge ${r.pts >= 8 ? 'badge-present' : (r.pts >= 6 ? 'badge-info' : 'badge-late')}">${r.grade}</span></td>
      </tr>
    `).join('');

    return `
      <div class="grid grid-3 mb-3">
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Internal Total</div>
            <div class="kpi-value">${summary.totalScore}<span class="text-muted" style="font-size:15px;">/${summary.maxScore}</span></div>
          </div>
          <div class="kpi-icon-box">${icon('award')}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Aggregate %</div>
            <div class="kpi-value">${summary.pct}%</div>
          </div>
          <div class="kpi-icon-box">${icon('trending-up')}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Projected SGPA</div>
            <div class="kpi-value">${summary.sgpa}</div>
            <div class="kpi-meta">Scale of 10.0</div>
          </div>
          <div class="kpi-icon-box">${icon('graduation-cap')}</div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Subject</th><th>UT-1</th><th>UT-2</th><th>Mid-Sem</th><th>Lab / TW</th><th>Total</th><th>Grade</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  function renderExamScheduleTable() {
    const exams = window.STORE.getState().examSchedule;
    const rows = exams.map((ex, idx) => {
      const sub = window.STORE.getSubject(ex.subjectId);
      const d = new Date(ex.date + 'T00:00:00');
      const dayLabel = d.toLocaleDateString('en-IN', { weekday: 'short' });
      return `
        <tr>
          <td>${idx + 1}</td>
          <td>
            <div class="font-semibold">${formatDisplayDate(ex.date)}</div>
            <div class="text-xs text-muted">${dayLabel}</div>
          </td>
          <td><div class="font-semibold">${esc(sub.name)}</div><div class="text-xs text-muted">${esc(sub.code)}</div></td>
          <td>${esc(ex.time)}</td>
          <td>${esc(ex.hall)}</td>
          <td><span class="badge badge-accent">${esc(ex.type)}</span></td>
        </tr>
      `;
    }).join('');

    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>#</th><th>Date</th><th>Subject</th><th>Time Slot</th><th>Exam Hall</th><th>Type</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderFeesAndLibrary(studentId) {
    const st = window.STORE.getStudent(studentId);
    const receipts = D.FEE_RECEIPTS[studentId] || [];
    const books = D.LIBRARY[studentId] || [];
    const balance = st.feeTotal - st.feePaid;

    const feeRows = receipts.length ? receipts.map((r) => `
      <tr>
        <td class="font-semibold">${esc(r.id)}</td>
        <td>${esc(r.date)}</td>
        <td>${esc(r.desc)}</td>
        <td>₹${r.amount.toLocaleString('en-IN')}</td>
        <td>${esc(r.mode)}</td>
        <td><span class="badge ${r.status === 'Paid' ? 'badge-present' : 'badge-absent'}">${esc(r.status)}</span></td>
      </tr>
    `).join('') : `<tr><td colspan="6" class="text-muted">No payment receipts recorded yet. Balance due by ${esc(st.feeDueDate)}.</td></tr>`;

    const bookRows = books.length ? books.map((b) => `
      <tr>
        <td><div class="font-semibold">${esc(b.title)}</div><div class="text-xs text-muted">${esc(b.author)}</div></td>
        <td>${esc(b.issued)}</td>
        <td>${esc(b.due)}</td>
        <td><span class="badge ${b.status === 'Overdue' ? 'badge-absent' : (b.status === 'Returned' ? 'badge-present' : 'badge-info')}">${esc(b.status)}</span></td>
      </tr>
    `).join('') : `<tr><td colspan="4" class="text-muted">No library books currently issued.</td></tr>`;

    return `
      <div class="grid grid-3 mb-3">
        <div class="kpi-card">
          <div><div class="kpi-label">Annual / Sem Fee</div><div class="kpi-value">₹${st.feeTotal.toLocaleString('en-IN')}</div></div>
          <div class="kpi-icon-box">${icon('credit-card')}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Paid Amount</div><div class="kpi-value text-present">₹${st.feePaid.toLocaleString('en-IN')}</div></div>
          <div class="kpi-icon-box">${icon('check-circle')}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">Balance Due</div><div class="kpi-value ${balance > 0 ? 'text-absent' : ''}">₹${balance.toLocaleString('en-IN')}</div>
            <div class="kpi-meta">${balance > 0 ? `Due by ${esc(st.feeDueDate)}` : 'All dues cleared'}</div></div>
          <div class="kpi-icon-box">${icon(balance > 0 ? 'alert-triangle' : 'shield')}</div>
        </div>
      </div>
      <div class="font-bold mb-2">Fee Payment History</div>
      <div class="table-wrap mb-3">
        <table class="data-table">
          <thead><tr><th>Receipt / Ref</th><th>Date</th><th>Description</th><th>Amount</th><th>Mode</th><th>Status</th></tr></thead>
          <tbody>${feeRows}</tbody>
        </table>
      </div>
      <div class="font-bold mb-2">Central Library Record</div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Book Title</th><th>Issued On</th><th>Due Date</th><th>Status</th></tr></thead>
          <tbody>${bookRows}</tbody>
        </table>
      </div>
    `;
  }

  function renderNoticesList(limit = null) {
    const notices = window.STORE.getState().notices;
    const sorted = [...notices].sort((a, b) => (b.pinned - a.pinned) || b.date.localeCompare(a.date));
    const list = limit ? sorted.slice(0, limit) : sorted;
    if (!list.length) return `<div class="empty-state">No notices published yet.</div>`;
    return `
      <div class="stack" style="gap:10px;">
        ${list.map((n) => `
          <div class="notice-item ${n.pinned ? 'pinned' : ''}">
            <div class="row-between">
              <div class="notice-title">${n.pinned ? `${icon('pin', 'icon-sm text-accent')} ` : ''}${esc(n.title)}</div>
              <span class="badge ${n.category === 'Exam' ? 'badge-late' : (n.category === 'Lab' ? 'badge-info' : 'badge-accent')}">${esc(n.category)}</span>
            </div>
            <div class="notice-body">${esc(n.body)}</div>
            <div class="notice-meta">
              <span>${esc(n.author)}</span>
              <span>•</span>
              <span>${formatDisplayDate(n.date)}</span>
              <span>•</span>
              <span>For: ${esc(n.audience)}</span>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderRemarksList(studentId, limit = null) {
    const remarks = window.STORE.getState().remarks
      .filter((r) => !studentId || r.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));
    const list = limit ? remarks.slice(0, limit) : remarks;
    if (!list.length) return `<p class="text-sm text-muted">No faculty remarks recorded yet.</p>`;
    return `
      <div class="stack" style="gap:10px;">
        ${list.map((r) => {
          const teacher = window.STORE.getTeacher(r.teacherId);
          const badgeCls = r.type === 'Alert' ? 'badge-absent' : (r.type === 'Positive' ? 'badge-present' : 'badge-info');
          return `
            <div class="notice-item">
              <div class="row-between">
                <div class="font-semibold text-sm">${esc(teacher?.name || 'Faculty')}</div>
                <span class="badge ${badgeCls}">${esc(r.type)}</span>
              </div>
              <div class="notice-body">${esc(r.text)}</div>
              <div class="notice-meta"><span>${formatDisplayDate(r.date)}</span></div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  window.SHARED = {
    esc,
    statusMeta,
    statusBadge,
    standingBadge,
    formatDisplayDate,
    getTodayDayName,
    getTodayStr,
    exportCSV,
    reportLetterhead,
    renderActiveOverrideBanner,
    renderTimetableGrid,
    renderDayTimeline,
    renderAttendanceCalendar,
    renderMarksTable,
    renderExamScheduleTable,
    renderFeesAndLibrary,
    renderNoticesList,
    renderRemarksList
  };
})();
