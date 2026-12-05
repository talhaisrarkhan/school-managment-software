import { Component, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { menuFor, tabsFor } from '../lib/menu.js';
import { ROLE_LABEL } from '../lib/format.js';
import Icon from './Icon.jsx';
import { Avatar } from './ui.jsx';

/** Keeps the menu usable if one screen fails to render; resets when the user navigates. */
class PageBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  componentDidCatch(error, info) { console.error('Page error:', error, info?.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card" style={{ padding: 24 }}>
        <h2>This screen could not be displayed</h2>
        <p className="muted" style={{ marginTop: 6 }}>Something unexpected happened. Try reloading, or choose another screen from the menu.</p>
        <button type="button" className="btn btn-primary" style={{ marginTop: 14 }} onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}

export default function Layout() {
  const { user, school, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); setMenu(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    if (!menu) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menu]);

  const groups = menuFor(user.role);
  const tabs = tabsFor(user.role);
  const home = ['student', 'parent'].includes(user.role) ? '/portal' : '/';

  return (
    <div className="app">
      <aside className={`sidebar no-print${open ? ' open' : ''}`} aria-label="Main navigation">
        <Link to={home} className="sidebar-brand" style={{ textDecoration: 'none' }}>
          <img src="/icon.svg" alt="" />
          <div style={{ minWidth: 0 }}>
            <div className="name">Taleem<span>360</span></div>
            <div className="school" title={school.school_name}>{school.school_name}</div>
          </div>
        </Link>
        <nav className="nav">
          {groups.map((g) => (
            <div className="nav-group" key={g.title || 'main'}>
              {g.title && <div className="nav-group-title">{g.title}</div>}
              {g.items.map((it) => (
                <NavLink key={it.to + it.label} to={it.to} end={it.to === '/' || it.to === '/portal' || it.to === '/students' || it.to === '/attendance' || it.to === '/leaves'}>
                  <Icon name={it.icon} /> {it.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      {open && <div className="backdrop no-print" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="main">
        <header className="topbar no-print">
          <button type="button" className="btn btn-ghost btn-icon menu-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <div className="session-chip">{ROLE_LABEL[user.role]} portal</div>
          <div className="spacer" />
          <Link to="/notices" className="btn btn-ghost btn-icon" aria-label="Notice board" title="Notice board"><Icon name="megaphone" /></Link>
          <button type="button" className="user-btn" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}>
            <Avatar name={user.full_name} />
            <div className="who"><b>{user.full_name}</b><span>{ROLE_LABEL[user.role]}</span></div>
            <Icon name="chevrondown" size={16} />
          </button>
          {menu && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 45 }} onClick={() => setMenu(false)} aria-hidden="true" />
              <div className="dropdown" role="menu">
                <div style={{ padding: '8px 10px 10px', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>
                  <b>{user.full_name}</b>
                  <div className="small muted">@{user.username} · {ROLE_LABEL[user.role]}</div>
                </div>
                <Link to="/account" role="menuitem"><Icon name="user" /> My account</Link>
                <Link to="/account#password" role="menuitem"><Icon name="lock" /> Change password</Link>
                <button type="button" role="menuitem" onClick={logout}><Icon name="logout" /> Sign out</button>
              </div>
            </>
          )}
        </header>
        <main className="content" id="main">
          <PageBoundary resetKey={loc.pathname}><Outlet /></PageBoundary>
        </main>
      </div>

      <nav className="bottom-nav no-print" aria-label="Quick navigation">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end>
            <Icon name={t.icon} />
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
