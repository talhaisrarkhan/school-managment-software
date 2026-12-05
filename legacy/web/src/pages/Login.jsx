import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth.jsx';
import { get, isNative, serverUrl, setServerUrl } from '../lib/api.js';
import Icon from '../components/Icon.jsx';
import { Field, ErrorBox, Modal } from '../components/ui.jsx';

const DEMO = [
  ['admin', 'Admin@123', 'Administrator'],
  ['principal', 'Principal@123', 'Principal'],
  ['teacher', 'Teacher@123', 'Teacher'],
  ['accountant', 'Accounts@123', 'Accountant'],
  ['librarian', 'Library@123', 'Librarian'],
  ['reception', 'Reception@123', 'Front office'],
  ['transport', 'Transport@123', 'Transport'],
  ['warden', 'Warden@123', 'Hostel warden'],
  ['parent', 'Parent@123', 'Parent'],
  ['student', 'Student@123', 'Student'],
];

const FEATURES = ['Admissions & student records', 'Attendance with SMS alerts', 'Exams, results & DMC', 'Fee challans & 1Bill / Kuickpay',
  'Payroll with EOBI & tax', 'Library, transport & hostel', 'Parent & student portal', 'iOS & Android apps'];

export function ServerSettings({ onClose }) {
  const [url, setUrl] = useState(serverUrl());
  const [state, setState] = useState(null);
  async function test() {
    setState('testing');
    try {
      const res = await fetch(`${url.replace(/\/+$/, '')}/api/health`);
      const d = await res.json();
      setState(d.ok ? 'ok' : 'fail');
    } catch { setState('fail'); }
  }
  return (
    <Modal
      title="Server address" onClose={onClose} size="sm"
      footer={<><button type="button" className="btn btn-secondary" onClick={test}>Test</button><button type="button" className="btn btn-primary" onClick={() => { setServerUrl(url); onClose(); window.location.reload(); }}>Save</button></>}
    >
      <Field label="School server URL" help="The address shown when the server starts with “npm run start:lan”, e.g. http://192.168.1.20:5050">
        <input value={url} onChange={(e) => { setUrl(e.target.value); setState(null); }} placeholder="http://192.168.1.20:5050" inputMode="url" autoCapitalize="off" />
      </Field>
      {state === 'testing' && <p className="muted small">Connecting…</p>}
      {state === 'ok' && <p className="small" style={{ color: 'var(--color-accent-700)' }}>Connected. Save to use this server.</p>}
      {state === 'fail' && <p className="small" style={{ color: 'var(--color-danger-700)' }}>Could not reach the server at this address.</p>}
    </Modal>
  );
}

export default function Login() {
  const { login } = useAuth();
  const [school, setSchool] = useState(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);

  useEffect(() => {
    document.title = 'Sign in · Taleem360';
    get('/public/school').then(setSchool).catch((e) => setError(e));
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await login(username.trim(), password); } catch (err) { setError(err); setBusy(false); }
  }

  return (
    <div className="login">
      <section className="login-brand">
        <div>
          <div className="row" style={{ gap: 12 }}>
            <img src="/icon.svg" alt="" width="48" height="48" style={{ borderRadius: 12 }} />
            <div>
              <div style={{ fontWeight: 800, fontSize: 22, letterSpacing: '-0.02em' }}>Taleem<span style={{ color: 'var(--color-accent-400)' }}>360</span></div>
              <div style={{ fontSize: 12, color: 'var(--color-primary-200)' }}>School &amp; College Management</div>
            </div>
          </div>
          <h1>{school?.school_name || 'One system for your whole campus'}</h1>
          <p className="lead">{school?.tagline ? `${school.tagline}. ` : ''}Admissions, attendance, exams, fees, payroll and parent communication — built for Pakistani schools and colleges.</p>
          <ul>{FEATURES.map((f) => <li key={f}><Icon name="checkcircle" /> {f}</li>)}</ul>
        </div>
        <div className="foot small" style={{ color: 'var(--color-primary-300)' }}>
          {school ? [school.address, school.city].filter(Boolean).join(', ') : ''}{school?.phone ? ` · ${school.phone}` : ''}
        </div>
      </section>

      <section className="login-form">
        <div className="box">
          <h2 style={{ fontSize: 22, marginBottom: 4 }}>Sign in</h2>
          <p className="muted" style={{ marginBottom: 20 }}>Use the username and password given by the school office.</p>
          {error && <div style={{ marginBottom: 14 }}><ErrorBox error={error} /></div>}
          <form onSubmit={submit}>
            <Field label="Username" htmlFor="u">
              <input id="u" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="off" autoCorrect="off" spellCheck={false} required />
            </Field>
            <Field label="Password" htmlFor="p">
              <div style={{ position: 'relative' }}>
                <input id="p" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required style={{ paddingRight: 64 }} />
                <button type="button" className="btn btn-ghost btn-sm" style={{ position: 'absolute', right: 4, top: 4 }} onClick={() => setShow((s) => !s)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
              </div>
            </Field>
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>

          {school?.demo_mode === '1' && (
            <div style={{ marginTop: 24 }}>
              <div className="divider" />
              <div className="small muted" style={{ marginBottom: 8 }}><b>Demo campus</b> — tap a role to fill its login:</div>
              <div className="demo-logins">
                {DEMO.map(([u, p, label]) => (
                  <button key={u} type="button" onClick={() => { setUsername(u); setPassword(p); setError(null); }}>
                    <b>{label}</b><span>{u}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isNative() && (
            <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 16 }} onClick={() => setServerOpen(true)}>
              <Icon name="server" /> Server: {serverUrl()}
            </button>
          )}
          <p className="small muted" style={{ marginTop: 20 }}>Forgot your password? Ask the school administrator to reset it.</p>
        </div>
      </section>
      {serverOpen && <ServerSettings onClose={() => setServerOpen(false)} />}
    </div>
  );
}
