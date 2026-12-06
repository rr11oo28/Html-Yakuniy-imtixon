import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { QUESTIONS } from './questions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

// .env faylini o‘qish (faqat serverda; frontendga VITE_ bo‘lmagan qiymatlar chiqmaydi)
try {
  for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {}

const PORT = Number(process.env.PORT) || 3001;
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin12345';
const EXAM_MS = 30 * 60 * 1000;
const TOTAL = QUESTIONS.length;

// ===== Ma’lumotlar bazasi (JSON fayl) =====
const DB_FILE = path.join(__dirname, 'data.json');
let db = { attempts: [] };
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch {}

const clients = new Set();
function notify() { for (const c of clients) c.write('event: change\ndata: 1\n\n'); }
function save() {
  fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db));
  fs.renameSync(DB_FILE + '.tmp', DB_FILE);
  notify();
}

function finalize(a, status) {
  if (a.status !== 'in_progress') return;
  a.status = status;
  a.finishedAt = status === 'timeout' ? a.expiresAt : Date.now();
  a.score = a.answers.filter((x) => x.correct).length;
}
function sweep() {
  let changed = false;
  const now = Date.now();
  for (const a of db.attempts) {
    if (a.status === 'in_progress' && now >= a.expiresAt) { finalize(a, 'timeout'); changed = true; }
  }
  if (changed) save();
}
setInterval(sweep, 10000);
setInterval(() => { for (const c of clients) c.write(': ping\n\n'); }, 25000);

function stateOf(a) {
  const now = Date.now();
  if (!a) return { status: 'none', server_now: now };
  if (a.status === 'in_progress' && now >= a.expiresAt) { finalize(a, 'timeout'); save(); }
  if (a.status !== 'in_progress') {
    return { status: a.status, score: a.score, total: a.total, started_at: a.startedAt, finished_at: a.finishedAt, server_now: now };
  }
  const q = QUESTIONS[a.step - 1];
  return {
    status: 'in_progress', expires_at: a.expiresAt, server_now: now, position: a.step, total: a.total,
    question: { id: a.step, body: q.body, options: q.options },   // to‘g‘ri javob yo‘q
  };
}

// ===== Express =====
const app = express();
app.use(express.json({ limit: '10kb' }));

const fail = (res, code, error) => res.status(code).json({ error });

function student(req, res, next) {
  const t = req.get('x-student-token');
  if (typeof t !== 'string' || t.length < 16 || t.length > 128) return fail(res, 401, 'auth_required');
  req.token = t;
  req.attempt = db.attempts.find((x) => x.token === t);
  next();
}

app.get('/api/state', student, (req, res) => res.json(stateOf(req.attempt)));

app.post('/api/start', student, (req, res) => {
  if (!req.attempt) {
    const f = String(req.body?.first ?? '').trim();
    const l = String(req.body?.last ?? '').trim();
    if (f.length < 2 || f.length > 60 || l.length < 2 || l.length > 60) return fail(res, 400, 'invalid_name');
    const key = `${f} ${l}`.toLowerCase();
    if (db.attempts.some((x) => x.nameKey === key)) return fail(res, 409, 'name_taken');
    const now = Date.now();
    req.attempt = {
      id: crypto.randomUUID(), token: req.token, first: f, last: l, nameKey: key,
      status: 'in_progress', startedAt: now, expiresAt: now + EXAM_MS, finishedAt: null,
      step: 1, score: 0, total: TOTAL, answers: [],
    };
    db.attempts.push(req.attempt);
    save();
  }
  res.json(stateOf(req.attempt));
});

app.post('/api/answer', student, (req, res) => {
  const a = req.attempt;
  if (!a) return fail(res, 404, 'no_attempt');
  const step = Number(req.body?.step);
  const sel = Number(req.body?.selected);
  if (!Number.isInteger(sel) || sel < 0 || sel > 3) return fail(res, 400, 'invalid_answer');
  if (a.status !== 'in_progress') return res.json(stateOf(a));
  if (Date.now() >= a.expiresAt) { finalize(a, 'timeout'); save(); return res.json(stateOf(a)); }
  if (step !== a.step) return res.json(stateOf(a));            // eski/takroriy so‘rov: o‘zgarmaydi
  const ok = QUESTIONS[a.step - 1].correct === sel;
  a.answers.push({ q: a.step, selected: sel, correct: ok, at: Date.now() });
  if (ok) a.score += 1;
  a.step += 1;
  if (a.step > a.total) finalize(a, 'finished');
  save();
  res.json(stateOf(a));
});

// ===== Admin =====
const sessions = new Set();
const fails = new Map(); // ip -> {n, t}
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

app.post('/api/admin/login', (req, res) => {
  const ip = req.ip;
  const f = fails.get(ip);
  if (f && Date.now() - f.t < 10 * 60 * 1000 && f.n >= 10) return fail(res, 429, 'too_many');
  const okUser = same(req.body?.username ?? '', ADMIN_USER);
  const okPass = same(req.body?.password ?? '', ADMIN_PASSWORD);
  if (!(okUser && okPass)) {
    fails.set(ip, { n: (f && Date.now() - f.t < 10 * 60 * 1000 ? f.n : 0) + 1, t: Date.now() });
    return fail(res, 401, 'bad_login');
  }
  fails.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.add(token);
  res.json({ token });
});

function admin(req, res, next) {
  const h = req.get('authorization') || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : String(req.query.token || '');
  if (!sessions.has(t)) return fail(res, 401, 'unauthorized');
  req.adminToken = t;
  next();
}

app.post('/api/admin/logout', admin, (req, res) => { sessions.delete(req.adminToken); res.json({ ok: true }); });

app.get('/api/admin/attempts', admin, (req, res) => {
  sweep();
  const rows = [...db.attempts].sort((a, b) => b.startedAt - a.startedAt).map((a) => ({
    id: a.id, status: a.status, started_at: a.startedAt, expires_at: a.expiresAt,
    finished_at: a.finishedAt, score: a.score, total: a.total,
    students: { first_name: a.first, last_name: a.last },
  }));
  res.json(rows);
});

app.get('/api/admin/stream', admin, (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  clients.add(res);
  req.on('close', () => clients.delete(res));
});

app.use('/api', (req, res) => fail(res, 404, 'not_found'));

// Production: yig‘ilgan frontendni (dist) xizmat qilish
const dist = path.join(root, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server ishga tushdi: http://localhost:${PORT}`);
  if (!process.env.ADMIN_PASSWORD) console.log('DIQQAT: admin paroli standart (admin12345). .env faylida ADMIN_PASSWORD ni o‘zgartiring!');
});
