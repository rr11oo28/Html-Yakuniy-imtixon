import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminApi, hasAdminToken } from '../api';
import { errMsg, fmt, mmss } from '../util';

export default function Admin() {
  const [auth, setAuth] = useState(hasAdminToken() ? 'in' : 'out');
  const expire = useCallback(() => setAuth('out'), []);
  const logout = async () => { await adminApi.logout(); setAuth('out'); };
  if (auth === 'out') return <Login onLogin={() => setAuth('in')} />;
  return <Dashboard onLogout={logout} onExpired={expire} />;
}

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await adminApi.login(email, password);
      onLogin();
    } catch (ex) {
      setErr(errMsg(ex));
      setBusy(false);
    }
  }

  return (
    <div className="shell">
      <header className="brand">Admin panel</header>
      <main className="wrap">
        <form className="card" onSubmit={submit}>
          <h1>Admin kirishi</h1>
          <label>Login<input type="text" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label>
          <label>Parol<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
          {err && <div className="error">{err}</div>}
          <button className="btn" disabled={busy}>{busy ? 'Kirilmoqda…' : 'Kirish'}</button>
        </form>
      </main>
    </div>
  );
}

const LABEL = { in_progress: 'Jarayonda', finished: 'Tugatilgan', timeout: 'Vaqti tugagan' };

function Dashboard({ onLogout, onExpired }) {
  const [rows, setRows] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('new');
  const [flt, setFlt] = useState('all');
  const [err, setErr] = useState('');
  const [live, setLive] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await adminApi.attempts());
      setErr('');
    } catch (e) {
      if (e.message === 'unauthorized') onExpired(); else setErr(errMsg(e));
    }
  }, [onExpired]);

  useEffect(() => {
    load();
    const t1 = setInterval(() => setNow(Date.now()), 1000);
    const t2 = setInterval(load, 30000);
    const es = adminApi.stream();
    let timer;
    es.addEventListener('change', () => { clearTimeout(timer); timer = setTimeout(load, 200); });
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    return () => { clearInterval(t1); clearInterval(t2); clearTimeout(timer); es.close(); };
  }, [load]);

  const list = useMemo(() => rows.map((a) => {
    const expired = a.status === 'in_progress' && new Date(a.expires_at).getTime() <= now;
    const status = expired ? 'timeout' : a.status;
    const left = status === 'in_progress'
      ? Math.max(0, Math.floor((new Date(a.expires_at).getTime() - now) / 1000)) : null;
    return {
      id: a.id,
      name: a.students ? `${a.students.first_name} ${a.students.last_name}` : '—',
      started: a.started_at, finished: a.finished_at, status, left,
      score: a.score, total: a.total,
      pct: a.total ? Math.round((a.score / a.total) * 100) : 0,
    };
  }), [rows, now]);

  const stats = useMemo(() => ({
    total: list.length,
    working: list.filter((r) => r.status === 'in_progress').length,
    finished: list.filter((r) => r.status === 'finished').length,
    unfinished: list.filter((r) => r.status !== 'finished').length,
    timeout: list.filter((r) => r.status === 'timeout').length,
  }), [list]);

  const shown = useMemo(() => {
    let r = list.filter((x) => (flt === 'all' || x.status === flt) &&
      x.name.toLowerCase().includes(q.trim().toLowerCase()));
    if (sort === 'high') r = [...r].sort((a, b) => b.score - a.score);
    else if (sort === 'low') r = [...r].sort((a, b) => a.score - b.score);
    return r;
  }, [list, q, sort, flt]);

  function csv() {
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const head = ['Ism-familiya', 'Boshlagan vaqti', 'Tugatgan vaqti', 'Ball', 'Maksimal ball', 'Foiz', 'Holat'];
    const body = shown.map((r) => [r.name, fmt(r.started), fmt(r.finished), r.score, r.total, r.pct + '%', LABEL[r.status]]);
    const text = '\ufeff' + [head, ...body].map((l) => l.map(esc).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'natijalar.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const cards = [
    ['Jami kirganlar', stats.total],
    ['Hozir ishlayotganlar', stats.working],
    ['Tugatganlar', stats.finished],
    ['Boshlagan, tugatmagan', stats.unfinished],
    ['Vaqti tugagan', stats.timeout],
  ];

  return (
    <div className="shell">
      <header className="brand row">
        <span>Admin panel <small className={live ? 'dot on' : 'dot'}>{live ? 'real vaqt' : 'ulanmoqda…'}</small></span>
        <button className="btn ghost" onClick={onLogout}>Chiqish</button>
      </header>
      <main className="wrap wide">
        {err && <div className="error">{err}</div>}
        <div className="stats">
          {cards.map(([t, n]) => <div className="stat" key={t}><b>{n}</b><span>{t}</span></div>)}
        </div>
        <div className="card">
          <div className="tools">
            <input placeholder="Ism bo‘yicha qidirish…" value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={flt} onChange={(e) => setFlt(e.target.value)}>
              <option value="all">Barcha holatlar</option>
              <option value="in_progress">Jarayonda</option>
              <option value="finished">Tugatilgan</option>
              <option value="timeout">Vaqti tugagan</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="new">Yangilari birinchi</option>
              <option value="high">Ball: yuqoridan pastga</option>
              <option value="low">Ball: pastdan yuqoriga</option>
            </select>
            <button className="btn" onClick={csv} disabled={!shown.length}>CSV yuklab olish</button>
          </div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr><th>№</th><th>Ism-familiya</th><th>Boshlagan</th><th>Tugatgan</th><th>Qolgan vaqt</th><th>Ball</th><th>Foiz</th><th>Holat</th></tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={r.id}>
                    <td>{i + 1}</td><td>{r.name}</td><td>{fmt(r.started)}</td><td>{fmt(r.finished)}</td>
                    <td>{r.left === null ? '—' : mmss(r.left)}</td>
                    <td>{r.score} / {r.total}</td><td>{r.pct}%</td>
                    <td><span className={'badge ' + r.status}>{LABEL[r.status]}</span></td>
                  </tr>
                ))}
                {!shown.length && <tr><td colSpan="8" className="center muted">Ma’lumot yo‘q</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
