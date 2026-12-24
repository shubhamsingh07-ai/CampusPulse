/* ==========================================================================
   Smart Attendance Upload, OCR Verification & Daily Absent Reports
   PVG College of Science and Commerce — CampusPulse Integration
   1. Teacher Portal: Smart Attendance (Upload → Verify → Report → History)
   2. HOD Portal: Daily Attendance Reports (Filters, Absent List, PDF/Excel Export, Audit Trail)
   3. Student Portal: Read-Only "Dates I Was Absent" Panel
   ========================================================================== */
(function () {
  const S = window.SHARED;
  const D = window.CAMPUS_DATA;

  const CLASSES = [
    { id: 'FY-BSC-CS', name: 'FY B.Sc. Computer Science', shortName: 'FY B.Sc. CS' },
    { id: 'SY-BSC-CS', name: 'SY B.Sc. Computer Science', shortName: 'SY B.Sc. CS' },
    { id: 'TY-BSC-CS', name: 'TY B.Sc. Computer Science', shortName: 'TY B.Sc. CS' }
  ];

  function confColor(pct) {
    if (pct >= 85) return '#16A34A';
    if (pct >= 68) return '#D97706';
    return '#DC2626';
  }

  function matchBadge(status) {
    switch (status) {
      case 'exact_roll': return `<span class="badge badge-present">Exact Roll Match</span>`;
      case 'exact_name': return `<span class="badge badge-present">Exact Name</span>`;
      case 'fuzzy_name': return `<span class="badge badge-info">Fuzzy Name Match</span>`;
      case 'duplicate': return `<span class="badge badge-late">Duplicate — Check</span>`;
      case 'uncertain': return `<span class="badge badge-late">Low Confidence</span>`;
      case 'manual': return `<span class="badge badge-accent">Added Manually</span>`;
      default: return `<span class="badge badge-absent">Unmatched</span>`;
    }
  }

  function renderAbsentReportCard(report, { showExport = true, exportQuery = '' } = {}) {
    if (!report || !report.found) {
      return `
        <div class="empty-state">
          ${icon('file-text', 'icon-lg')}
          <h4>No Saved Attendance Found</h4>
          <p class="text-sm mt-1">Select a different date, class, division, or subject — or upload &amp; confirm an attendance sheet first.</p>
        </div>
      `;
    }

    const absentList = report.absentStudents || [];
    const absentItemsHtml = absentList.length ? absentList.map((st, idx) => `
      <div class="absent-item">
        <div class="row" style="gap:12px;">
          <span class="absent-num">${idx + 1}</span>
          <div>
            <div class="font-bold text-sm">${S.esc(st.name)}</div>
            <div class="text-xs text-muted">
              Roll No: <strong>${S.esc(st.rollNo || '—')}</strong>
              ${report.subjectId === 'ALL' ? ` · ${S.esc(st.subjectName || st.subjectCode)}` : ''}
              ${st.date && !report.sessionId ? ` · ${S.formatDisplayDate(st.date)}` : ''}
              ${st.note ? ` · Note: ${S.esc(st.note)}` : ''}
            </div>
          </div>
        </div>
        <span class="badge badge-absent">Absent</span>
      </div>
    `).join('') : `
      <div class="alert alert-success">
        ${icon('check-circle')}
        <div class="alert-body">
          <div class="alert-title">Zero Absences!</div>
          Every student was marked present for this lecture (100% attendance).
        </div>
      </div>
    `;

    const exportBtns = showExport ? `
      <div class="row-wrap no-print">
        <button type="button" class="btn btn-sm" data-action="smart-export" data-format="pdf" data-query="${S.esc(exportQuery)}">${icon('download', 'icon-sm')} Export PDF</button>
        <button type="button" class="btn btn-sm" data-action="smart-export" data-format="xlsx" data-query="${S.esc(exportQuery)}">${icon('download', 'icon-sm')} Export Excel (.xlsx)</button>
        <button type="button" class="btn btn-sm" data-action="smart-export" data-format="csv" data-query="${S.esc(exportQuery)}">${icon('download', 'icon-sm')} CSV</button>
        <button type="button" class="btn btn-sm" data-action="print-report">${icon('printer', 'icon-sm')} Print</button>
      </div>
    ` : '';

    return `
      <div class="absent-report-card">
        <div class="absent-report-header">
          <div>
            <div class="text-xs font-bold text-accent" style="text-transform:uppercase;letter-spacing:0.06em;">PVG College of Science and Commerce</div>
            <h3 class="mt-1">Daily Absent Report</h3>
            <div class="text-sm text-secondary mt-1">
              <strong>Date:</strong> ${S.formatDisplayDate(report.date)} &nbsp;·&nbsp;
              <strong>Class:</strong> ${S.esc(report.className)} &nbsp;·&nbsp;
              <strong>Division:</strong> ${S.esc(report.divisionName)}
            </div>
            <div class="text-sm text-secondary">
              <strong>Subject:</strong> ${S.esc(report.subjectName)} &nbsp;·&nbsp;
              <strong>Faculty:</strong> ${S.esc(report.teacherName)}
              ${report.source === 'smart_ocr' ? ' &nbsp;<span class="badge badge-accent">Smart OCR Verified</span>' : ''}
            </div>
          </div>
          ${exportBtns}
        </div>

        <div class="grid grid-4 mb-3">
          <div style="padding:12px 14px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);">
            <div class="text-xs text-muted font-semibold">TOTAL STUDENTS</div>
            <div class="font-bold" style="font-size:24px;">${report.totalStudents}</div>
          </div>
          <div style="padding:12px 14px;border-radius:10px;background:var(--present-bg);border:1px solid var(--present-border);">
            <div class="text-xs text-present font-semibold">PRESENT</div>
            <div class="font-bold text-present" style="font-size:24px;">${report.presentCount}</div>
          </div>
          <div style="padding:12px 14px;border-radius:10px;background:var(--absent-bg);border:1px solid var(--absent-border);">
            <div class="text-xs text-absent font-semibold">ABSENT</div>
            <div class="font-bold text-absent" style="font-size:24px;">${report.absentCount}</div>
          </div>
          <div style="padding:12px 14px;border-radius:10px;background:var(--accent-soft);border:1px solid var(--accent-border);">
            <div class="text-xs text-accent font-semibold">ATTENDANCE %</div>
            <div class="font-bold text-accent" style="font-size:24px;">${report.attendancePct}%</div>
            <div class="text-xs text-muted">${report.presentCount} / ${report.totalStudents} × 100</div>
          </div>
        </div>

        <div class="row-between mb-2">
          <div class="font-bold text-absent" style="font-size:14.5px;">Absent Students (${absentList.length})</div>
          <span class="text-xs text-muted">Only absent students are shown — present students are excluded.</span>
        </div>
        <div class="absent-list">${absentItemsHtml}</div>
      </div>
    `;
  }

  // ==========================================================================
  // Teacher Portal → Smart Attendance (4-step workflow)
  // ==========================================================================
  function renderTeacherSmart(ctx) {
    const teacher = window.STORE.getTeacher(ctx.teacherId);
    const isCT = teacher.isClassTeacher;
    const wl = window.STORE.getTeacherWorkload(teacher.id);
    const allowedSubjects = isCT ? window.STORE.getSubjects() : (wl.assignedSubjects.length ? wl.assignedSubjects : []);
    const sm = ctx.ui.smart;
    const meta = sm.meta || {};
    const classes = window.STORE.getClasses ? window.STORE.getClasses() : ((meta.classes && meta.classes.length) ? meta.classes : CLASSES);
    const slots = window.STORE.getEffectiveSchedule(sm.attendanceDate).slots.filter((sl) => !sl.isBreak);
    const ocrEngines = (meta.ocr && meta.ocr.engines) || {};

    if (!allowedSubjects.some((s) => s.id === sm.subjectId) && allowedSubjects.length) {
      sm.subjectId = allowedSubjects[0].id;
    }

    const tab = sm.tab || 'upload';
    const hasDraft = !!(sm.verifyRows && sm.verifyRows.length);
    const hasReport = !!(sm.lastReport && sm.lastReport.found);

    const stepsHtml = `
      <div class="smart-steps no-print">
        <button type="button" class="smart-step ${tab === 'upload' ? 'active' : (hasDraft ? 'done' : '')}" data-action="smart-tab" data-tab="upload">
          <span class="smart-step-num">1</span>
          <span>Upload Sheet</span>
        </button>
        <button type="button" class="smart-step ${tab === 'verify' ? 'active' : (hasReport ? 'done' : '')}" data-action="smart-tab" data-tab="verify" ${!hasDraft ? 'disabled style="opacity:0.55;cursor:not-allowed;"' : ''}>
          <span class="smart-step-num">2</span>
          <span>Verify OCR (${hasDraft ? sm.verifyRows.length : 0})</span>
        </button>
        <button type="button" class="smart-step ${tab === 'report' ? 'active' : (hasReport ? 'done' : '')}" data-action="smart-tab" data-tab="report" ${!hasReport ? 'disabled style="opacity:0.55;cursor:not-allowed;"' : ''}>
          <span class="smart-step-num">3</span>
          <span>Daily Absent Report</span>
        </button>
        <button type="button" class="smart-step ${tab === 'history' ? 'active' : ''}" data-action="smart-tab" data-tab="history">
          <span class="smart-step-num">4</span>
          <span>Previous Uploads</span>
        </button>
      </div>
    `;

    let bodyHtml = '';

    // --- Step 1: Upload & Metadata ---
    if (tab === 'upload') {
      const noSubjectsAlert = !allowedSubjects.length ? `
        <div class="alert alert-danger mb-3">
          ${icon('alert-triangle')}
          <div class="alert-body">
            <div class="alert-title">No Subjects Assigned Yet</div>
            Teachers can only manage Smart Attendance for their assigned subjects. Please ask the HOD to assign a subject to you first.
          </div>
        </div>
      ` : '';

      const ocrBadge = ocrEngines.paddleocr
        ? `<span class="badge badge-present">PaddleOCR + OpenCV Ready</span>`
        : ocrEngines.easyocr
          ? `<span class="badge badge-present">EasyOCR Ready</span>`
          : ocrEngines.tesseract
            ? `<span class="badge badge-info">Tesseract Ready</span>`
            : `<span class="badge badge-late">Built-in PDF &amp; Pillow Analyzer Active</span>`;

      const sampleLinks = (meta.sampleSheets && meta.sampleSheets.length) ? `
        <div class="mt-3" style="padding:12px 14px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border);">
          <div class="font-semibold text-xs text-muted mb-2">TEST WITH SAMPLE ATTENDANCE SHEETS (Download &amp; Upload above):</div>
          <div class="row-wrap">
            ${meta.sampleSheets.map((fn) => `<a class="btn btn-sm" href="/api/smart-attendance/samples/${encodeURIComponent(fn)}" download>${icon('download', 'icon-sm')} ${S.esc(fn)}</a>`).join('')}
          </div>
        </div>
      ` : '';

      const progressHtml = sm.uploading ? `
        <div class="mt-3" style="padding:14px 16px;border-radius:12px;background:var(--accent-soft);border:1px solid var(--accent-border);">
          <div class="row-between text-sm font-semibold text-accent">
            <span>${icon('scan', 'icon-sm')} ${S.esc(sm.progressText || 'Processing attendance sheet with OCR...')}</span>
            <span>${sm.progressPct || 40}%</span>
          </div>
          <div class="upload-progress">
            <div class="upload-progress-bar" style="width:${sm.progressPct || 40}%;"></div>
          </div>
        </div>
      ` : '';

      const fileSelectedHtml = sm.selectedFile ? `
        <div class="row-between mt-3" style="padding:11px 14px;border-radius:10px;background:var(--present-bg);border:1px solid var(--present-border);">
          <div class="row" style="gap:9px;">
            ${icon('file-check', 'text-present')}
            <div>
              <div class="font-bold text-sm text-present">${S.esc(sm.selectedFile.name)}</div>
              <div class="text-xs text-muted">${(sm.selectedFile.size / 1024).toFixed(1)} KB · Ready for OCR extraction</div>
            </div>
          </div>
          <button type="button" class="btn btn-sm" data-action="smart-clear-file">Remove</button>
        </div>
      ` : '';

      bodyHtml = `
        ${noSubjectsAlert}
        <div class="card">
          <div class="ocr-status-banner mb-3">
            <div class="row" style="gap:9px;">
              ${icon('sparkles', 'text-accent')}
              <div>
                <div class="font-bold text-sm">Smart Attendance Sheet Reader (No Face Recognition)</div>
                <div class="text-xs text-muted">Reads printed/handwritten student names, Roll Nos, P/A marks, ticks (✓), and crosses (✗) from images or PDFs.</div>
              </div>
            </div>
            ${ocrBadge}
          </div>

          <div class="grid grid-3 mb-3">
            <div class="field">
              <label for="sm-year">Academic Year</label>
              <select id="sm-year" class="select" data-action="smart-field" data-field="academicYear">
                ${['2026-27', '2025-26', '2024-25'].map((y) => `<option value="${y}" ${sm.academicYear === y ? 'selected' : ''}>${y}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="sm-class">Class</label>
              <select id="sm-class" class="select" data-action="smart-field" data-field="classId">
                ${classes.map((c) => `<option value="${c.id}" ${sm.classId === c.id ? 'selected' : ''}>${S.esc(c.name)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="sm-div">Division</label>
              <select id="sm-div" class="select" data-action="smart-field" data-field="divisionId">
                <option value="DIV-A" ${sm.divisionId === 'DIV-A' ? 'selected' : ''}>Division A</option>
                <option value="DIV-B" ${sm.divisionId === 'DIV-B' ? 'selected' : ''}>Division B</option>
              </select>
            </div>
            <div class="field">
              <label for="sm-sub">Subject ${isCT ? '(All — Class Teacher)' : '(Your Assigned)'}</label>
              <select id="sm-sub" class="select" data-action="smart-field" data-field="subjectId" ${!allowedSubjects.length ? 'disabled' : ''}>
                ${allowedSubjects.map((s) => `<option value="${s.id}" ${sm.subjectId === s.id ? 'selected' : ''}>${S.esc(s.code)} — ${S.esc(s.name)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="sm-date">Lecture Date</label>
              <input id="sm-date" class="input" type="date" value="${sm.attendanceDate}" data-action="smart-field" data-field="attendanceDate" />
            </div>
            <div class="field">
              <label for="sm-slot">Lecture Time Slot</label>
              <select id="sm-slot" class="select" data-action="smart-field" data-field="slotId">
                ${slots.map((sl) => `<option value="${sl.id}" ${sm.slotId === sl.id ? 'selected' : ''}>${S.esc(sl.label)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="dropzone" id="smart-dropzone" data-action="smart-pick-file" role="button" tabindex="0" aria-label="Upload attendance sheet">
            <input type="file" id="smart-file-input" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" style="display:none;" />
            <div class="dropzone-icon">${icon('upload', 'icon-lg')}</div>
            <h3>Drag &amp; drop attendance sheet here</h3>
            <p class="text-sm text-muted mt-1">Supports <strong>JPG, JPEG, PNG, or PDF</strong> (max 10 MB). Printed or handwritten sheets with P, A, ✓, ✗ marks.</p>
            <div class="mt-2">
              <span class="btn btn-sm btn-soft">${icon('upload', 'icon-sm')} Browse File</span>
            </div>
          </div>

          ${fileSelectedHtml}
          ${progressHtml}

          <div class="row-between mt-3" style="flex-wrap:wrap;gap:10px;">
            <span class="text-xs text-muted">
              ${icon('shield', 'icon-sm')} Attendance is <strong>never saved automatically</strong>. You will verify every extracted row in Step 2.
            </span>
            <button type="button" class="btn btn-primary" data-action="smart-process-upload" ${!sm.selectedFile || sm.uploading || !allowedSubjects.length ? 'disabled' : ''}>
              ${icon('scan', 'icon-sm')} Extract &amp; Match Attendance
            </button>
          </div>

          ${sampleLinks}
        </div>
      `;
    }

    // --- Step 2: Manual Verification Table ---
    else if (tab === 'verify') {
      const dbStudents = window.STORE.getStudents();
      const rows = sm.verifyRows || [];
      const uncertainCount = rows.filter((r) => r.status === 'UNCERTAIN' || !r.studentId).length;
      const pCount = rows.filter((r) => r.status === 'P').length;
      const aCount = rows.filter((r) => r.status === 'A').length;

      const warnHtml = (sm.warnings || []).map((w) => `
        <div class="alert alert-warning mb-2">${icon('info')}<div class="alert-body">${S.esc(w)}</div></div>
      `).join('');

      const dupBanner = sm.duplicateExists ? `
        <div class="alert alert-danger mb-3">
          ${icon('alert-triangle')}
          <div class="alert-body">
            <div class="alert-title">Duplicate Lecture Detected (${S.esc(sm.attendanceDate)} · ${S.esc(sm.slotId)})</div>
            Attendance is already saved for this date &amp; slot. Check the box below and provide a reason if you want to overwrite it (logged in the Audit Trail).
            <div class="row-wrap mt-2">
              <label class="row text-sm" style="cursor:pointer;">
                <input type="checkbox" data-action="smart-toggle-overwrite" ${sm.overwrite ? 'checked' : ''} />
                <span>Overwrite existing attendance</span>
              </label>
              <input class="input" style="min-width:240px;padding:5px 9px;" type="text" placeholder="Reason for correction..." value="${S.esc(sm.correctionReason || '')}" data-action="smart-correction-reason" />
            </div>
          </div>
        </div>
      ` : '';

      const tableRows = rows.map((r, idx) => {
        const isUnresolved = r.status === 'UNCERTAIN' || !r.studentId;
        const rowCls = !r.studentId ? 'verify-row-unmatched' : (r.needsReview || r.status === 'UNCERTAIN' ? 'verify-row-review' : '');
        const matchedOpt = dbStudents.map((st) => `<option value="${st.id}" ${r.studentId === st.id ? 'selected' : ''}>${S.esc(st.rollNo)} — ${S.esc(st.name)}</option>`).join('');
        const cCol = confColor(r.confidence || 0);
        return `
          <tr class="${rowCls}">
            <td class="text-xs text-muted">${idx + 1}</td>
            <td>
              <div class="font-semibold text-sm">${S.esc(r.extractedName || '—')}</div>
              <div class="text-xs text-muted">Mark read: <strong>${S.esc(r.extractedMark || '?')}</strong>${r.extractedRollNo ? ` · Roll: ${S.esc(r.extractedRollNo)}` : ''}</div>
              ${r.note ? `<div class="text-xs text-late mt-1">${S.esc(r.note)}</div>` : ''}
            </td>
            <td style="min-width:205px;">
              <select class="select" style="width:100%;padding:5px 8px;font-size:12.5px;" data-action="smart-row-student" data-idx="${idx}">
                <option value="">— Select student manually —</option>
                ${matchedOpt}
              </select>
            </td>
            <td>
              <div class="conf-meter">
                <div class="conf-track"><div class="conf-fill" style="width:${Math.min(100, r.confidence || 0)}%;background:${cCol};"></div></div>
                <strong class="text-xs" style="color:${cCol};">${r.confidence || 0}%</strong>
              </div>
            </td>
            <td>${matchBadge(r.matchStatus)}</td>
            <td>
              <div class="status-group">
                ${['P', 'A', 'L', 'E'].map((c) => `
                  <button type="button" class="status-btn ${c} ${r.status === c ? 'active' : ''}" data-action="smart-row-status" data-idx="${idx}" data-status="${c}">${c}</button>
                `).join('')}
              </div>
              ${isUnresolved ? `<div class="text-xs text-absent font-semibold mt-1">Verify required</div>` : ''}
            </td>
            <td>
              <button type="button" class="btn btn-sm" data-action="smart-remove-row" data-idx="${idx}" title="Remove unreadable/non-student row">×</button>
            </td>
          </tr>
        `;
      }).join('');

      const missingHtml = (sm.missingStudents && sm.missingStudents.length) ? `
        <div class="card mt-3" style="padding:14px 16px;background:var(--bg-subtle);">
          <div class="row-between mb-2" style="flex-wrap:wrap;gap:8px;">
            <div class="font-bold text-sm">Students Missing From Uploaded Sheet (${sm.missingStudents.length})</div>
            <button type="button" class="btn btn-sm btn-soft" data-action="smart-add-all-missing">+ Add All Missing as Present</button>
          </div>
          <div class="row-wrap" style="gap:6px;">
            ${sm.missingStudents.map((ms) => `
              <button type="button" class="btn btn-sm" data-action="smart-add-missing" data-student="${ms.id}">+ ${S.esc(ms.rollNo)} ${S.esc(ms.name)}</button>
            `).join('')}
          </div>
        </div>
      ` : '';

      bodyHtml = `
        ${warnHtml}
        ${dupBanner}
        <div class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">Verify Extracted Attendance (${S.esc(sm.attendanceDate)} · ${S.esc(sm.subjectId)})</div>
              <div class="card-subtitle">Engine: <strong>${S.esc(sm.ocrEngine || 'OCR')}</strong> · File: ${S.esc(sm.uploadedFilename || '—')} · Unmatched/uncertain rows are NEVER marked Absent automatically.</div>
            </div>
            <div class="row-wrap">
              <span class="badge badge-present">P: ${pCount}</span>
              <span class="badge badge-absent">A: ${aCount}</span>
              <span class="badge ${uncertainCount ? 'badge-late' : 'badge-present'}">Needs Review: ${uncertainCount}</span>
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>#</th><th>Extracted From Sheet</th><th>Matched DB Student (Roll No)</th><th>Confidence</th><th>Match Status</th><th>Attendance Status</th><th></th></tr>
              </thead>
              <tbody>${tableRows}</tbody>
            </table>
          </div>

          ${missingHtml}

          <div class="rollcall-sticky-bar">
            <div class="text-sm text-secondary">
              ${uncertainCount
                ? `<span class="text-absent font-semibold">Resolve ${uncertainCount} unverified/unmatched row(s) before confirming (or remove non-student rows).</span>`
                : `<span class="text-present font-semibold">All ${rows.length} student rows verified and ready to save to SQLite DB!</span>`}
            </div>
            <div class="row-wrap">
              <button type="button" class="btn" data-action="smart-tab" data-tab="upload">← Back</button>
              <button type="button" class="btn btn-primary" data-action="smart-confirm-save" ${uncertainCount > 0 || (sm.duplicateExists && !sm.overwrite) ? 'disabled' : ''}>
                ${icon('check-circle', 'icon-sm')} Confirm &amp; Save Attendance
              </button>
            </div>
          </div>
        </div>
      `;
    }

    // --- Step 3: Automatic Summary & Daily Absent Student Report ---
    else if (tab === 'report') {
      const q = sm.lastReport && sm.lastReport.sessionId
        ? `sessionId=${encodeURIComponent(sm.lastReport.sessionId)}`
        : `date=${encodeURIComponent(sm.attendanceDate)}&subjectId=${encodeURIComponent(sm.subjectId)}`;
      bodyHtml = `
        <div class="alert alert-success mb-3 no-print">
          ${icon('check-circle')}
          <div class="alert-body">
            <div class="alert-title">Attendance Saved Permanently to SQLite Database</div>
            Summary counts and the Daily Absent Report below are generated directly from verified database records and synced live to Student &amp; HOD dashboards.
          </div>
        </div>
        ${renderAbsentReportCard(sm.lastReport, { showExport: true, exportQuery: q })}
      `;
    }

    // --- Step 4: Previous Uploads & Records ---
    else if (tab === 'history') {
      const uploads = sm.uploads || [];
      const rows = uploads.length ? uploads.map((u) => `
        <tr>
          <td>
            <div class="font-semibold">${S.formatDisplayDate(u.attendanceDate)}</div>
            <div class="text-xs text-muted">${S.esc(u.slotId)} · ${S.esc(u.className)} (${S.esc(u.divisionName)})</div>
          </td>
          <td>
            <div class="font-semibold">${S.esc(u.subjectName)}</div>
            <div class="text-xs text-muted">${S.esc(u.originalFilename)} · ${S.esc(u.ocrEngine)}</div>
          </td>
          <td><span class="badge ${u.status === 'confirmed' ? 'badge-present' : 'badge-late'}">${u.status === 'confirmed' ? 'Verified & Saved' : 'Pending Review'}</span></td>
          <td>${u.status === 'confirmed' ? `<strong>${u.presentCount}/${u.totalStudents}</strong> (${u.attendancePct}%)<div class="text-xs text-absent">${u.absentCount} absent</div>` : '—'}</td>
          <td>
            ${u.status === 'confirmed' && u.sessionId
              ? `<button type="button" class="btn btn-sm btn-soft" data-action="smart-view-session-report" data-session="${u.sessionId}">Absent Report</button>`
              : `<span class="text-xs text-muted">Draft</span>`}
          </td>
        </tr>
      `).join('') : `<tr><td colspan="5" class="text-muted" style="text-align:center;padding:24px;">No Smart Attendance uploads yet. Upload your first attendance sheet in Step 1!</td></tr>`;

      bodyHtml = `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Previous Smart Attendance Uploads</div>
              <div class="card-subtitle">Stored permanently in SQLite table <code>attendance_uploads</code></div>
            </div>
            <button type="button" class="btn btn-sm" data-action="smart-refresh-uploads">${icon('refresh', 'icon-sm')} Refresh</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date &amp; Class</th><th>Subject &amp; File</th><th>Status</th><th>Summary</th><th>Report</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    return `<div class="stack">${stepsHtml}${bodyHtml}</div>`;
  }

  // ==========================================================================
  // HOD Portal → Daily Attendance Reports + Audit Trail
  // ==========================================================================
  function renderHodDailyReports(ctx) {
    const hr = ctx.ui.hodReports;
    const classes = window.STORE.getClasses ? window.STORE.getClasses() : CLASSES;
    const subjects = window.STORE.getSubjects();
    const teachers = window.STORE.getTeachers();
    const report = hr.report;

    const exportQ = hr.selectedSessionId
      ? `sessionId=${encodeURIComponent(hr.selectedSessionId)}`
      : `date=${encodeURIComponent(hr.date || '')}&classId=${encodeURIComponent(hr.classId || 'ALL')}&divisionId=${encodeURIComponent(hr.divisionId || 'ALL')}&subjectId=${encodeURIComponent(hr.subjectId || 'ALL')}&teacherId=${encodeURIComponent(hr.teacherId || 'ALL')}`;

    const sessionRows = (report && report.sessions && report.sessions.length) ? report.sessions.map((s) => `
      <tr>
        <td><div class="font-semibold">${S.formatDisplayDate(s.date)}</div><div class="text-xs text-muted">${S.esc(s.slotId)}</div></td>
        <td><div class="font-semibold">${S.esc(s.subjectName)}</div><div class="text-xs text-muted">${S.esc(s.subjectCode)}</div></td>
        <td>${S.esc(s.teacherName)}</td>
        <td><span class="badge ${s.source === 'smart_ocr' ? 'badge-accent' : 'badge-neutral'}">${s.source === 'smart_ocr' ? 'Smart OCR' : 'Manual'}</span></td>
        <td><strong>${s.present}/${s.total}</strong> (${s.attendancePct}%)</td>
        <td class="${s.absent > 0 ? 'text-absent font-bold' : 'text-present'}">${s.absent}</td>
        <td><button type="button" class="btn btn-sm btn-soft" data-action="hod-pick-session-report" data-session="${s.id}">Absent List</button></td>
      </tr>
    `).join('') : `<tr><td colspan="7" class="text-muted" style="text-align:center;padding:20px;">No saved attendance sessions match these filters.</td></tr>`;

    const auditRows = (hr.auditLogs && hr.auditLogs.length) ? hr.auditLogs.map((a) => `
      <tr>
        <td class="text-xs">${S.esc(new Date(a.createdAt).toLocaleString('en-IN'))}</td>
        <td><div class="font-semibold text-sm">${S.esc(a.studentName)}</div><div class="text-xs text-muted">${S.esc(a.rollNo)}</div></td>
        <td class="text-xs">${S.esc(a.sessionId)}</td>
        <td>${S.statusBadge(a.oldStatus)} → ${S.statusBadge(a.newStatus)}</td>
        <td class="text-xs"><strong>${S.esc(a.changedBy)}</strong><div class="text-muted">${S.esc(a.reason || a.source)}</div></td>
      </tr>
    `).join('') : `<tr><td colspan="5" class="text-muted" style="text-align:center;padding:18px;">No OCR or manual attendance corrections logged yet.</td></tr>`;

    return `
      <div class="stack">
        <div class="card no-print">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <div class="card-title">Daily Attendance &amp; Absent Report Filters</div>
              <div class="card-subtitle">All figures &amp; absent lists are queried live from saved SQLite records (<code>campuspulse.db</code>)</div>
            </div>
            <div class="row-wrap">
              <button type="button" class="btn btn-sm" data-action="hod-clear-report-date">All Dates (History)</button>
              <button type="button" class="btn btn-sm btn-primary" data-action="hod-load-daily-report">${icon('search', 'icon-sm')} Generate Report</button>
            </div>
          </div>

          <div class="grid grid-4" style="gap:12px;">
            <div class="field">
              <label for="hr-date">Date (blank = all history)</label>
              <input id="hr-date" class="input" type="date" value="${S.esc(hr.date || '')}" data-action="hod-rf" data-field="date" />
            </div>
            <div class="field">
              <label for="hr-class">Class</label>
              <select id="hr-class" class="select" data-action="hod-rf" data-field="classId">
                <option value="ALL" ${hr.classId === 'ALL' ? 'selected' : ''}>All Classes</option>
                ${classes.map((c) => `<option value="${c.id}" ${hr.classId === c.id ? 'selected' : ''}>${S.esc(c.shortName)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="hr-div">Division</label>
              <select id="hr-div" class="select" data-action="hod-rf" data-field="divisionId">
                <option value="ALL" ${hr.divisionId === 'ALL' ? 'selected' : ''}>All Divisions</option>
                <option value="DIV-A" ${hr.divisionId === 'DIV-A' ? 'selected' : ''}>Division A</option>
                <option value="DIV-B" ${hr.divisionId === 'DIV-B' ? 'selected' : ''}>Division B</option>
              </select>
            </div>
            <div class="field">
              <label for="hr-sub">Subject</label>
              <select id="hr-sub" class="select" data-action="hod-rf" data-field="subjectId">
                <option value="ALL" ${hr.subjectId === 'ALL' ? 'selected' : ''}>All Subjects</option>
                ${subjects.map((s) => `<option value="${s.id}" ${hr.subjectId === s.id ? 'selected' : ''}>${S.esc(s.code)} — ${S.esc(s.short)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="hr-tr">Faculty / Teacher</label>
              <select id="hr-tr" class="select" data-action="hod-rf" data-field="teacherId">
                <option value="ALL" ${hr.teacherId === 'ALL' ? 'selected' : ''}>All Teachers</option>
                ${teachers.map((t) => `<option value="${t.id}" ${hr.teacherId === t.id ? 'selected' : ''}>${S.esc(t.name)}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>

        ${renderAbsentReportCard(report, { showExport: true, exportQuery: exportQ })}

        <div class="card no-print">
          <div class="card-header">
            <div>
              <div class="card-title">Saved Session History</div>
              <div class="card-subtitle">Click <strong>Absent List</strong> on any lecture to view its exact absent student report &amp; export</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date &amp; Slot</th><th>Subject</th><th>Teacher</th><th>Source</th><th>Present / Total</th><th>Absent</th><th>Report</th></tr></thead>
              <tbody>${sessionRows}</tbody>
            </table>
          </div>
        </div>

        <div class="card no-print">
          <div class="card-header">
            <div>
              <div class="card-title">${icon('history', 'icon-sm')} Attendance Correction Audit Trail</div>
              <div class="card-subtitle">Every OCR-vs-teacher edit and overwritten attendance session is logged permanently</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Timestamp</th><th>Student</th><th>Session</th><th>Change</th><th>By &amp; Reason</th></tr></thead>
              <tbody>${auditRows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // Student Portal → Read-Only "Dates I Was Absent" Card
  // ==========================================================================
  function renderStudentAbsentDatesCard(studentId) {
    const absSessions = window.STORE.getState().sessions
      .filter((s) => s.records[studentId] === 'A')
      .sort((a, b) => (b.date + b.slotId).localeCompare(a.date + a.slotId));

    const rows = absSessions.slice(0, 30).map((s, idx) => {
      const sub = window.STORE.getSubject(s.subjectId);
      const slot = window.STORE.getSlot(s.slotId);
      return `
        <tr>
          <td>${idx + 1}</td>
          <td class="font-semibold">${S.formatDisplayDate(s.date)} <span class="text-xs text-muted">(${S.esc(s.dayName)})</span></td>
          <td>${S.esc(slot?.label || s.slotId)}</td>
          <td><strong>${S.esc(sub?.name || s.subjectId)}</strong> <span class="text-xs text-muted">${S.esc(sub?.code || '')}</span></td>
          <td class="text-xs text-muted">${S.esc(s.notes?.[studentId] || '—')}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title text-absent">Dates I Was Absent (${absSessions.length})</div>
            <div class="card-subtitle">Read-only record from official college database — students cannot edit attendance</div>
          </div>
          <span class="badge badge-neutral">${icon('lock', 'icon-sm')} Read-Only</span>
        </div>
        ${absSessions.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th>Absent Date</th><th>Time Slot</th><th>Subject</th><th>Remarks</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        ` : `<div class="alert alert-success">${icon('check-circle')}<div class="alert-body">No absent dates recorded. Great attendance!</div></div>`}
      </div>
    `;
  }

  window.SMART_VIEWS = {
    teacherSmart: renderTeacherSmart,
    hodDailyReports: renderHodDailyReports,
    renderAbsentReportCard,
    renderStudentAbsentDatesCard
  };
})();
