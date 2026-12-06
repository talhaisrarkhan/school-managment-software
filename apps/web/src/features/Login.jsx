'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../lib/auth.jsx';
import { get, isNative, serverUrl, setServerUrl } from '../lib/api.js';
import Icon from '../components/Icon.jsx';
import ThemeMenu from '../components/ThemeMenu.jsx';
import { Field, ErrorBox, Modal } from '../components/ui.jsx';

const FEATURES = ['City-wise School Marketplace', 'Superadmin Approval & Analytics', 'Admissions & Student Records', 'Attendance with SMS Alerts',
  'IBCC / BISE / HEC Exams', 'Fee Challans & 1Bill / Kuickpay', 'Payroll with EOBI & Tax', 'Parent & Student Portal'];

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
        <span className="cn-grain" aria-hidden="true" />
        <span className="glow a" aria-hidden="true" />
        <div>
          <div className="login-logo">
            <img src="/icon.svg" alt="" width="46" height="46" />
            <div>
              <div className="name">Taleem<span>360</span></div>
              <div className="sub">School Marketplace &amp; Campus OS</div>
            </div>
          </div>
          <div className="login-eyebrow">{school?.school_name || 'Taleem360 Platform'}</div>
          <h1>One connected system <span className="cn-text-muted">for every school &amp; academy</span></h1>
          <p className="lead">City-wise institutional discovery for families, paired with admissions, attendance, exams, fees, payroll, and Superadmin governance.</p>
          <ul className="login-features">
            {FEATURES.map((f, i) => <li key={f} style={{ animationDelay: `${0.2 + i * 0.04}s` }}><Icon name="checkcircle" /> {f}</li>)}
          </ul>
          <div className="row" style={{ marginTop: 22 }}>
            <Link href="/" className="btn btn-primary btn-lg"><Icon name="compass" /> Browse Marketplace</Link>
            <Link href="/signup" className="btn btn-ghost btn-lg">Register your school →</Link>
          </div>
        </div>
        <div className="foot">
          {school ? [school.address, school.city].filter(Boolean).join(', ') : ''}{school?.phone ? ` · ${school.phone}` : ''}
        </div>
      </section>

      <section className="login-form">
        <ThemeMenu className="login-theme" />
        <div className="box">
          <h2>Welcome back</h2>
          <p className="cn-mono" style={{ marginBottom: 22, fontSize: 12.5, lineHeight: '20px' }}>Use the username and password given by the school office.</p>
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

          {isNative() && (
            <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 16 }} onClick={() => setServerOpen(true)}>
              <Icon name="server" /> Server: {serverUrl()}
            </button>
          )}
          <div className="row between" style={{ marginTop: 18 }}>
            <Link href="/signup" className="small" style={{ fontWeight: 600 }}>New school? Request registration →</Link>
            <span className="row" style={{ gap: 14 }}>
              <a href="/download" className="small muted">Get the app</a>
              <Link href="/" className="small muted">Marketplace</Link>
            </span>
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>Forgot your password? Ask your administrator or platform superadmin to reset it.</p>
        </div>
      </section>
      {serverOpen && <ServerSettings onClose={() => setServerOpen(false)} />}
    </div>
  );
}
