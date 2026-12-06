import { useEffect, useRef, useState } from 'react';
import { studentApi } from '../api';
import { errMsg, fmt, mmss } from '../util';

const Shell = ({ children }) => (
  <div className="shell">
    <header className="brand">HTML Yakuniy Imtihon</header>
    <main className="wrap">{children}</main>
  </div>
);

export default function Student() {
  const [st, setSt] = useState(null);
  const [offset, setOffset] = useState(0);
  const [fatal, setFatal] = useState('');

  const apply = (d) => {
    setOffset(new Date(d.server_now).getTime() - Date.now());
    setSt(d);
  };

  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const data = await studentApi.state();
        if (!off) apply(data);
      } catch (e) {
        if (!off) setFatal(errMsg(e));
      }
    })();
    return () => { off = true; };
  }, []);

  if (fatal)
    return (
      <Shell>
        <div className="card">
          <h2>Xatolik</h2>
          <p>{fatal}</p>
          <button className="btn" onClick={() => location.reload()}>Qayta yuklash</button>
        </div>
      </Shell>
    );
  if (!st) return <Shell><div className="card center">Yuklanmoqda…</div></Shell>;
  if (st.status === 'none') return <Shell><Start onStarted={apply} /></Shell>;
  if (st.status === 'in_progress')
    return <Shell><Exam key={st.position} st={st} offset={offset} onState={apply} /></Shell>;
  return <Shell><Result st={st} /></Shell>;
}

function Start({ onStarted }) {
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const valid = first.trim().length >= 2 && last.trim().length >= 2;

  async function submit(e) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setErr('');
    try {
      onStarted(await studentApi.start(first, last));
    } catch (e) {
      setErr(errMsg(e));
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h1>Xush kelibsiz</h1>
      <p className="muted">Testni boshlashdan oldin ism va familiyangizni kiriting.</p>
      <ul className="rules">
        <li>30 ta savol, har biri 1 ball</li>
        <li>Vaqt: 30 daqiqa. Tugagach test avtomatik topshiriladi</li>
        <li>Oldingi savolga qaytib bo‘lmaydi, javob o‘zgartirilmaydi</li>
        <li>Faqat bitta urinish beriladi</li>
      </ul>
      <label>Ism<input value={first} onChange={(e) => setFirst(e.target.value)} maxLength={60} autoComplete="given-name" /></label>
      <label>Familiya<input value={last} onChange={(e) => setLast(e.target.value)} maxLength={60} autoComplete="family-name" /></label>
      {err && <div className="error">{err}</div>}
      <button className="btn" disabled={!valid || busy}>{busy ? 'Boshlanmoqda…' : 'Testni boshlash'}</button>
    </form>
  );
}

const remain = (st, offset) =>
  Math.max(0, Math.floor((new Date(st.expires_at).getTime() - (Date.now() + offset)) / 1000));

function Exam({ st, offset, onState }) {
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [left, setLeft] = useState(() => remain(st, offset));
  const syncing = useRef(false);

  // Brauzer "orqaga" tugmasi va sahifani tark etishdan himoya (holat baribir serverda)
  useEffect(() => {
    history.pushState(null, '', location.href);
    const onPop = () => history.pushState(null, '', location.href);
    const onUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('popstate', onPop);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      const r = remain(st, offset);
      setLeft(r);
      if (r <= 0 && !syncing.current) {
        syncing.current = true;
        studentApi.state().then(onState).catch((e) => setErr(errMsg(e))).finally(() => setTimeout(() => { syncing.current = false; }, 1500));
      }
    }, 500);
    return () => clearInterval(t);
  }, []);

  async function next() {
    if (sel === null || busy) return;
    setBusy(true);
    setErr('');
    try {
      onState(await studentApi.answer(st.position, sel));
    } catch (e) {
      setErr(errMsg(e));
    }
    setBusy(false);
  }

  const last = st.position === st.total;
  return (
    <div className="card">
      <div className="topbar">
        <span>Savol {st.position} / {st.total}</span>
        <span className={'timer' + (left <= 300 ? ' warn' : '')}>{mmss(left)}</span>
      </div>
      <div className="progress"><div style={{ width: `${((st.position - 1) / st.total) * 100}%` }} /></div>
      <h2 className="q">{st.question.body}</h2>
      <div className="options">
        {st.question.options.map((o, i) => (
          <label key={i} className={'opt' + (sel === i ? ' on' : '')}>
            <input type="radio" name="opt" checked={sel === i} onChange={() => setSel(i)} disabled={busy} />
            <span>{o}</span>
          </label>
        ))}
      </div>
      {err && <div className="error">{err}</div>}
      <button className="btn" onClick={next} disabled={sel === null || busy}>
        {busy ? 'Yuborilmoqda…' : last ? 'Testni yakunlash' : 'Keyingi savol'}
      </button>
    </div>
  );
}

function Result({ st }) {
  const pct = st.total ? Math.round((st.score / st.total) * 100) : 0;
  return (
    <div className="card center">
      <h1>{st.status === 'timeout' ? 'Vaqt tugadi' : 'Test yakunlandi'}</h1>
      <div className="score">{st.score}<span> / {st.total}</span></div>
      <p className="pct">{pct}%</p>
      <p className="muted">Boshlangan: {fmt(st.started_at)}<br />Tugagan: {fmt(st.finished_at)}</p>
      <p className="muted">Natijangiz saqlandi. Qayta topshirish mumkin emas.</p>
    </div>
  );
}
