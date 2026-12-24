<<<<<<< HEAD
/* Zero-dependency HTTP Server + Real SQLite Database API + Python OCR Bridge
   CampusPulse — PVG College of Science and Commerce
=======
/* Zero-dependency HTTP Server + Real SQLite Database API for CampusPulse
>>>>>>> origin/main
   Start with: node server.js  (http://127.0.0.1:4173)
   Database file: data/campuspulse.db (created automatically) */
const http = require('http');
const fs = require('fs');
const path = require('path');
<<<<<<< HEAD
const os = require('os');
const { spawn } = require('child_process');
=======
>>>>>>> origin/main
const dbLayer = require('./db');

const PORT = Number(process.env.PORT) || 4173;
const ROOT = __dirname;
<<<<<<< HEAD
const UPLOAD_DIR = path.join(ROOT, 'data', 'uploads');
const SAMPLES_DIR = path.join(ROOT, 'data', 'samples');
const OCR_SCRIPT = path.join(ROOT, 'ocr_service', 'ocr_processor.py');
const EXPORTER_SCRIPT = path.join(ROOT, 'ocr_service', 'report_exporter.py');
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB hard limit

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(SAMPLES_DIR)) fs.mkdirSync(SAMPLES_DIR, { recursive: true });
=======
>>>>>>> origin/main

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
<<<<<<< HEAD
  '.jpeg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
=======
>>>>>>> origin/main
  '.ico': 'image/x-icon'
};

function sendJson(res, status, obj, extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders });
  res.end(JSON.stringify(obj));
}

<<<<<<< HEAD
function readBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBytes) {
        req.destroy();
        reject(new Error('Request payload exceeds maximum allowed size (10 MB upload limit).'));
        return;
      }
      chunks.push(c);
    });
=======
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
>>>>>>> origin/main
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

<<<<<<< HEAD
function runPython(scriptPath, args, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const proc = spawn('python', [scriptPath, ...args], {
      cwd: path.dirname(scriptPath),
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error('Python OCR process timed out.'));
    }, timeoutMs);
    proc.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
    proc.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(stderr.trim() || stdout.trim() || `Python exited with code ${code}`));
      } else {
        resolve(stdout.trim());
      }
    });
  });
}

function validateFileMagic(buf, ext) {
  if (!buf || buf.length < 8) return false;
  if (ext === '.jpg' || ext === '.jpeg') {
    return buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF;
  }
  if (ext === '.png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
  }
  if (ext === '.pdf') {
    return buf.slice(0, 5).toString('ascii') === '%PDF-';
  }
  return false;
}

function sanitizeFilename(name) {
  return path.basename(String(name || 'sheet')).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}

function getAuth(req, body = {}) {
  const role = req.headers['x-campuspulse-role'] || body.authRole || '';
  const userId = req.headers['x-campuspulse-user-id'] || body.authUserId || '';
  return dbLayer.verifyUserAuthorized(role, userId);
}

function getOcrEngineStatus() {
  return runPython(OCR_SCRIPT, ['--check-engines'], 10000)
    .then((out) => JSON.parse(out))
    .catch((err) => ({ ok: false, error: err.message, engines: { primary: 'unavailable' } }));
}

let cachedOcrStatus = null;

http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const urlPath = parsedUrl.pathname;
  const qp = Object.fromEntries(parsedUrl.searchParams.entries());

  try {
    // --- Existing SQLite Database REST API ---
=======
http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // --- SQLite Database REST API ---
  try {
>>>>>>> origin/main
    if (urlPath === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        engine: 'SQLite (node:sqlite)',
        dbFile: 'data/campuspulse.db',
        initialized: dbLayer.hasState(),
        counts: dbLayer.getCounts()
      });
    }
    if (urlPath === '/api/state' && req.method === 'GET') {
      const state = dbLayer.loadState();
      return sendJson(res, 200, { ok: true, state, counts: dbLayer.getCounts() });
    }
    if (urlPath === '/api/state' && req.method === 'POST') {
      const payload = await readBody(req);
      if (!payload || !payload.state) return sendJson(res, 400, { ok: false, error: 'Missing state object' });
      const result = dbLayer.saveState(payload.state);
      return sendJson(res, 200, result);
    }
    if (urlPath === '/api/students' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, students: dbLayer.getAllStudentsDetailed() });
    }
    if (urlPath === '/api/export/db-json' && req.method === 'GET') {
      const state = dbLayer.loadState() || {};
      return sendJson(res, 200, { exportedAt: new Date().toISOString(), engine: 'SQLite', counts: dbLayer.getCounts(), state }, {
        'Content-Disposition': 'attachment; filename="campuspulse_database_backup.json"'
      });
    }
    if (urlPath === '/api/reset' && req.method === 'POST') {
      dbLayer.resetDb();
      return sendJson(res, 200, { ok: true });
    }
<<<<<<< HEAD

    // --- Smart Attendance & OCR REST APIs ---
    if (urlPath === '/api/smart-attendance/meta' && req.method === 'GET') {
      if (!cachedOcrStatus) cachedOcrStatus = await getOcrEngineStatus();
      const meta = dbLayer.getSmartMeta();
      const samples = fs.existsSync(SAMPLES_DIR)
        ? fs.readdirSync(SAMPLES_DIR).filter((f) => /\.(png|jpg|jpeg|pdf)$/i.test(f))
        : [];
      return sendJson(res, 200, {
        ok: true,
        ...meta,
        maxUploadBytes: MAX_UPLOAD_BYTES,
        allowedTypes: ['jpg', 'jpeg', 'png', 'pdf'],
        ocr: cachedOcrStatus,
        sampleSheets: samples
      });
    }

    // Download sample sheet for quick testing
    if (urlPath.startsWith('/api/smart-attendance/samples/') && req.method === 'GET') {
      const fname = path.basename(urlPath);
      const sp = path.join(SAMPLES_DIR, fname);
      if (!sp.startsWith(SAMPLES_DIR) || !fs.existsSync(sp)) {
        return sendJson(res, 404, { ok: false, error: 'Sample file not found' });
      }
      const ext = path.extname(sp).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${fname}"`
      });
      res.end(fs.readFileSync(sp));
      return;
    }

    // Upload & run Python OCR extraction (does NOT save attendance until teacher confirms!)
    if (urlPath === '/api/smart-attendance/upload' && req.method === 'POST') {
      const body = await readBody(req);
      const auth = getAuth(req, body);
      if (!auth.ok || (auth.role !== 'teacher' && auth.role !== 'hod')) {
        return sendJson(res, 403, { ok: false, error: 'Only authorized teachers or HOD can upload attendance sheets.' });
      }

      const {
        academicYear = '2026-27',
        classId = 'SY-BSC-CS',
        divisionId = 'DIV-A',
        subjectId,
        attendanceDate,
        slotId = 'S1',
        filename,
        fileBase64
      } = body;

      if (!subjectId || !attendanceDate || !filename || !fileBase64) {
        return sendJson(res, 400, { ok: false, error: 'Missing required fields: subjectId, attendanceDate, filename, or file data.' });
      }

      // Subject assignment permission check for teachers
      if (auth.role === 'teacher' && !dbLayer.teacherCanManageSubject(auth.user.id, subjectId)) {
        return sendJson(res, 403, {
          ok: false,
          error: 'You can only upload attendance for your assigned subjects (unless you are the Class Teacher).'
        });
      }

      const safeName = sanitizeFilename(filename);
      const ext = path.extname(safeName).toLowerCase();
      if (!['.jpg', '.jpeg', '.png', '.pdf'].includes(ext)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid file type. Allowed formats: JPG, JPEG, PNG, PDF.' });
      }

      // Strip optional data URL prefix
      const cleanB64 = String(fileBase64).replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(cleanB64, 'base64');
      if (!buf.length) return sendJson(res, 400, { ok: false, error: 'Uploaded file is empty.' });
      if (buf.length > MAX_UPLOAD_BYTES) {
        return sendJson(res, 413, { ok: false, error: `File too large (${(buf.length / (1024 * 1024)).toFixed(1)} MB). Max allowed size is 10 MB.` });
      }
      if (!validateFileMagic(buf, ext)) {
        return sendJson(res, 400, { ok: false, error: 'Uploaded file signature does not match its extension. Please upload a real JPG, PNG, or PDF file.' });
      }

      const uploadId = `UPL_${Date.now()}`;
      const storedFilename = `${uploadId}_${safeName}`;
      const storedPath = path.join(UPLOAD_DIR, storedFilename);
      fs.writeFileSync(storedPath, buf);

      // Prepare students JSON for fuzzy matching in Python OCR processor
      const dbStudents = dbLayer.getStudentsForMatching(classId, divisionId);
      const tmpStudentsPath = path.join(os.tmpdir(), `cp_students_${uploadId}.json`);
      fs.writeFileSync(tmpStudentsPath, JSON.stringify(dbStudents), 'utf8');

      let ocrResult;
      try {
        const rawOut = await runPython(OCR_SCRIPT, ['--file', storedPath, '--students', tmpStudentsPath], 90000);
        ocrResult = JSON.parse(rawOut);
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: `OCR processing failed: ${err.message}` });
      } finally {
        try { fs.unlinkSync(tmpStudentsPath); } catch (_) {}
      }

      if (!ocrResult || !ocrResult.ok) {
        return sendJson(res, 422, { ok: false, error: (ocrResult && ocrResult.error) || 'Failed to extract attendance sheet.' });
      }

      // Check duplicate warning right away (informational — teacher resolves at confirm)
      const dup = dbLayer.findDuplicateSession({ attendanceDate, slotId, subjectId, classId, divisionId });

      const savedUpload = dbLayer.createAttendanceUpload({
        id: uploadId,
        teacherId: auth.role === 'teacher' ? auth.user.id : (body.teacherId || 'T1'),
        subjectId,
        classId,
        divisionId,
        academicYear,
        attendanceDate,
        slotId,
        originalFilename: safeName,
        storedPath: `data/uploads/${storedFilename}`,
        fileType: ext.replace('.', '').toUpperCase(),
        fileSize: buf.length,
        ocrEngine: ocrResult.engine,
        status: 'pending_verification',
        extracted: ocrResult,
        warnings: ocrResult.warnings || []
      });

      return sendJson(res, 200, {
        ok: true,
        upload: savedUpload,
        ocr: ocrResult,
        duplicateExists: !!dup,
        existingSessionId: dup ? dup.id : null
      });
    }

    // Confirm & Save verified Smart Attendance (atomic SQLite write + audit trail + Daily Absent Report)
    if (urlPath === '/api/smart-attendance/confirm' && req.method === 'POST') {
      const body = await readBody(req);
      const auth = getAuth(req, body);
      if (!auth.ok || (auth.role !== 'teacher' && auth.role !== 'hod')) {
        return sendJson(res, 403, { ok: false, error: 'Only authorized teachers or HOD can confirm attendance.' });
      }
      if (auth.role === 'teacher' && body.subjectId && !dbLayer.teacherCanManageSubject(auth.user.id, body.subjectId)) {
        return sendJson(res, 403, { ok: false, error: 'You are not authorized to confirm attendance for this subject.' });
      }

      const result = dbLayer.confirmSmartAttendance({
        uploadId: body.uploadId || null,
        teacherId: auth.role === 'teacher' ? auth.user.id : (body.teacherId || 'T1'),
        verifiedByName: auth.user.name,
        records: body.records,
        notes: body.notes || {},
        extractedMap: body.extractedMap || {},
        overwrite: !!body.overwrite,
        correctionReason: body.correctionReason || '',
        classId: body.classId,
        divisionId: body.divisionId,
        academicYear: body.academicYear,
        subjectId: body.subjectId,
        attendanceDate: body.attendanceDate,
        slotId: body.slotId
      });

      if (!result.ok) {
        return sendJson(res, result.status || 400, result);
      }
      return sendJson(res, 200, result);
    }

    // List previous Smart Attendance uploads
    if (urlPath === '/api/smart-attendance/uploads' && req.method === 'GET') {
      const auth = getAuth(req);
      if (!auth.ok || (auth.role !== 'teacher' && auth.role !== 'hod')) {
        return sendJson(res, 403, { ok: false, error: 'Only teachers and HOD can view attendance upload history.' });
      }
      const filterTeacher = auth.role === 'teacher' && !auth.isClassTeacher ? auth.user.id : (qp.teacherId || null);
      const uploads = dbLayer.listAttendanceUploads({ teacherId: filterTeacher, limit: 60 });
      return sendJson(res, 200, { ok: true, uploads });
    }

    // Daily Absent Student Report (generated strictly from saved SQLite records!)
    if (urlPath === '/api/reports/daily-absent' && req.method === 'GET') {
      const auth = getAuth(req);
      if (!auth.ok || (auth.role !== 'teacher' && auth.role !== 'hod')) {
        return sendJson(res, 403, { ok: false, error: 'Only authorized teachers or HOD can access daily absent reports.' });
      }
      const report = dbLayer.getDailyAbsentReport({
        sessionId: qp.sessionId || null,
        date: qp.date || null,
        classId: qp.classId || null,
        divisionId: qp.divisionId || null,
        subjectId: qp.subjectId || null,
        teacherId: auth.role === 'teacher' && !auth.isClassTeacher ? auth.user.id : (qp.teacherId || null)
      });
      return sendJson(res, 200, report);
    }

    // Export Daily Absent Report as Real PDF or Real Excel (.xlsx)
    if (urlPath === '/api/reports/daily-absent/export' && req.method === 'GET') {
      const auth = getAuth(req, { authRole: qp.authRole, authUserId: qp.authUserId });
      if (!auth.ok || (auth.role !== 'teacher' && auth.role !== 'hod')) {
        return sendJson(res, 403, { ok: false, error: 'Unauthorized export request.' });
      }
      const fmt = String(qp.format || 'pdf').toLowerCase();
      if (!['pdf', 'xlsx', 'csv'].includes(fmt)) {
        return sendJson(res, 400, { ok: false, error: 'Format must be pdf, xlsx, or csv.' });
      }
      const report = dbLayer.getDailyAbsentReport({
        sessionId: qp.sessionId || null,
        date: qp.date || null,
        classId: qp.classId || null,
        divisionId: qp.divisionId || null,
        subjectId: qp.subjectId || null,
        teacherId: auth.role === 'teacher' && !auth.isClassTeacher ? auth.user.id : (qp.teacherId || null)
      });

      const baseFile = `PVG_Daily_Absent_Report_${report.date || 'all'}`;
      if (fmt === 'csv') {
        const lines = [
          ['PVG College of Science and Commerce — Daily Absent Student Report'],
          ['Date', report.date, 'Class', report.className, 'Division', report.divisionName, 'Subject', report.subjectName],
          ['Total Students', report.totalStudents, 'Present', report.presentCount, 'Absent', report.absentCount, 'Attendance %', `${report.attendancePct}%`],
          [],
          ['Sr. No', 'Roll No', 'Absent Student Name', 'Status']
        ];
        report.absentStudents.forEach((st, i) => lines.push([i + 1, st.rollNo, st.name, 'Absent']));
        const csv = lines.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${baseFile}.csv"`
        });
        res.end(csv);
        return;
      }

      const tmpIn = path.join(os.tmpdir(), `cp_rep_${Date.now()}.json`);
      const tmpOut = path.join(os.tmpdir(), `cp_rep_${Date.now()}.${fmt}`);
      fs.writeFileSync(tmpIn, JSON.stringify(report), 'utf8');
      try {
        await runPython(EXPORTER_SCRIPT, ['--format', fmt, '--input', tmpIn, '--output', tmpOut], 20000);
        const bytes = fs.readFileSync(tmpOut);
        res.writeHead(200, {
          'Content-Type': fmt === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${baseFile}.${fmt}"`,
          'Content-Length': bytes.length
        });
        res.end(bytes);
      } finally {
        try { fs.unlinkSync(tmpIn); } catch (_) {}
        try { fs.unlinkSync(tmpOut); } catch (_) {}
      }
      return;
    }

    // Audit Log of Attendance Corrections (HOD & Class Teacher)
    if (urlPath === '/api/audit-log' && req.method === 'GET') {
      const auth = getAuth(req);
      if (!auth.ok || (auth.role !== 'hod' && !(auth.role === 'teacher' && auth.isClassTeacher))) {
        return sendJson(res, 403, { ok: false, error: 'Audit trail is restricted to HOD and Class Teacher.' });
      }
      return sendJson(res, 200, { ok: true, logs: dbLayer.getAuditLog({ sessionId: qp.sessionId || null, limit: 80 }) });
    }

    // Student Read-Only Absent Dates endpoint
    if (urlPath === '/api/student/absent-dates' && req.method === 'GET') {
      const auth = getAuth(req);
      if (!auth.ok) return sendJson(res, 403, { ok: false, error: 'Unauthorized.' });
      const targetId = auth.role === 'student' ? auth.user.id : qp.studentId;
      if (!targetId) return sendJson(res, 400, { ok: false, error: 'Missing studentId.' });
      return sendJson(res, 200, { ok: true, absentDates: dbLayer.getStudentAbsentDates(targetId) });
    }
=======
>>>>>>> origin/main
  } catch (err) {
    console.error('API Error:', err);
    return sendJson(res, 500, { ok: false, error: err.message });
  }

  // --- Static Web App Files ---
  let filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(content);
  });
}).listen(PORT, '127.0.0.1', () => {
  console.log(`CampusPulse running at http://127.0.0.1:${PORT}`);
  console.log(`SQLite Database ready at ${dbLayer.DB_PATH}`);
});
