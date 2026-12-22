/* Zero-dependency HTTP Server + Real SQLite Database API for CampusPulse
   Start with: node server.js  (http://127.0.0.1:4173)
   Database file: data/campuspulse.db (created automatically) */
const http = require('http');
const fs = require('fs');
const path = require('path');
const dbLayer = require('./db');

const PORT = Number(process.env.PORT) || 4173;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, obj, extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // --- SQLite Database REST API ---
  try {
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
