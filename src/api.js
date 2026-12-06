const SKEY = 'exam_token';
const AKEY = 'admin_token';

// Har bir brauzer uchun tasodifiy identifikator (sessiya o‘rnida)
export function studentToken() {
  let t = localStorage.getItem(SKEY);
  if (!t) {
    const a = new Uint8Array(24);
    crypto.getRandomValues(a);
    t = [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(SKEY, t);
  }
  return t;
}

async function req(path, { method = 'GET', body, headers = {} } = {}) {
  let r;
  try {
    r = await fetch('/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('network');
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'server_error');
  return d;
}

const sh = () => ({ 'x-student-token': studentToken() });
export const studentApi = {
  state: () => req('/state', { headers: sh() }),
  start: (first, last) => req('/start', { method: 'POST', headers: sh(), body: { first, last } }),
  answer: (step, selected) => req('/answer', { method: 'POST', headers: sh(), body: { step, selected } }),
};

const ah = () => ({ Authorization: 'Bearer ' + sessionStorage.getItem(AKEY) });
export const hasAdminToken = () => Boolean(sessionStorage.getItem(AKEY));
export const adminApi = {
  async login(username, password) {
    const d = await req('/admin/login', { method: 'POST', body: { username, password } });
    sessionStorage.setItem(AKEY, d.token);
  },
  async logout() {
    try { await req('/admin/logout', { method: 'POST', headers: ah() }); } catch {}
    sessionStorage.removeItem(AKEY);
  },
  attempts: async () => {
    try { return await req('/admin/attempts', { headers: ah() }); }
    catch (e) { if (e.message === 'unauthorized') sessionStorage.removeItem(AKEY); throw e; }
  },
  stream: () => new EventSource('/api/admin/stream?token=' + encodeURIComponent(sessionStorage.getItem(AKEY) || '')),
};
