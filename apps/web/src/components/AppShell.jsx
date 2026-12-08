'use client';

import { Component, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth, homeFor } from '@/lib/auth';
import { activeGroup, isActive, menuFor, tabsFor } from '@/lib/menu';
import { ROLE_LABEL } from '@/lib/format';
import Icon from './Icon';
import QuickSearch from './QuickSearch';
import ThemeMenu from './ThemeMenu';
import { Avatar } from './ui';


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

/** A sidebar section: only its heading shows until it is opened; one section is open at a time. */
function NavGroup({ group, pathname, open, onToggle }) {
  if (!group.title) return <div className="nav-group">{group.items.map((it) => <NavItem key={it.to + it.label} item={it} pathname={pathname} />)}</div>;
  const id = `nav-${group.title.replace(/\W+/g, '-').toLowerCase()}`;
  const current = group.items.some((it) => isActive(pathname, it.to));
  return (
    <div className={`nav-group${open ? ' open' : ''}`}>
      <button type="button" className={`nav-group-toggle${current ? ' current' : ''}`} aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <Icon name={group.icon || 'list'} /> <span>{group.title}</span> <Icon name="chevrondown" />
      </button>
      {open && <div className="nav-sub" id={id}>{group.items.map((it) => <NavItem key={it.to + it.label} item={it} pathname={pathname} />)}</div>}
    </div>
  );
}

function NavItem({ item, pathname }) {
  const active = isActive(pathname, item.to);
  return (
    <Link href={item.to} className={active ? 'active' : undefined} aria-current={active ? 'page' : undefined}>
      <Icon name={item.icon} /> {item.label}
    </Link>
  );
}

export default function AppShell({ children }) {
  const { user, school, logout } = useAuth();
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const groups = useMemo(() => menuFor(user.role), [user.role]);
  const tabs = useMemo(() => tabsFor(user.role), [user.role]);
  const [openGroup, setOpenGroup] = useState(() => activeGroup(groups, pathname));

  // Navigating opens the section that holds the new page (other sections close).
  useEffect(() => { const g = activeGroup(groups, pathname); if (g) setOpenGroup(g); }, [groups, pathname]);

  // Close overlays on every navigation.
  useEffect(() => { setDrawer(false); setUserMenu(false); }, [pathname]);

  // Topbar gains a soft shadow once the page scrolls.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Ctrl/Cmd+K opens quick search; Escape closes menus.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch((s) => !s); }
      else if (e.key === 'Escape') { setUserMenu(false); setDrawer(false); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <aside className={`sidebar no-print${drawer ? ' open' : ''}`} aria-label="Main navigation">
        <Link href={homeFor(user.role)} className="sidebar-brand">
          <img src="/icon.svg" alt="" width="38" height="38" />
          <div style={{ minWidth: 0 }}>
            <div className="brand-name">Taleem<span>360</span></div>
            <div className="school" title={school.school_name}>{school.school_name}</div>
          </div>
        </Link>
        <nav className="nav">
          {groups.map((g) => (
            <NavGroup
              key={g.title || 'main'} group={g} pathname={pathname} open={openGroup === g.title}
              onToggle={() => setOpenGroup((o) => (o === g.title ? '' : g.title))}
            />
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="sidebar-card">
            <b>Find any screen fast</b>
            Press <kbd>Ctrl</kbd> + <kbd>K</kbd> to search the menu.
          </div>
        </div>
      </aside>
      {drawer && <div className="backdrop no-print" onClick={() => setDrawer(false)} aria-hidden="true" />}

      <div className="main">
        <header className={`topbar no-print${scrolled ? ' scrolled' : ''}`}>
          <button type="button" className="btn btn-ghost btn-icon menu-btn" onClick={() => setDrawer(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <div className="session-chip">{ROLE_LABEL[user.role]} portal</div>
          <div className="spacer" />
          <button type="button" className="quick-search" onClick={() => setSearch(true)} aria-label="Quick search">
            <Icon name="search" /><span className="label">Search screens…</span><kbd>Ctrl K</kbd>
          </button>
          <ThemeMenu />
          <Link href="/notices" className="btn btn-ghost btn-icon" aria-label="Notice board" title="Notice board"><Icon name="megaphone" /></Link>
          <button type="button" className="user-btn" onClick={() => setUserMenu((m) => !m)} aria-haspopup="menu" aria-expanded={userMenu}>
            <Avatar name={user.full_name} />
            <div className="who"><b>{user.full_name}</b><span>{ROLE_LABEL[user.role]}</span></div>
            <Icon name="chevrondown" size={16} />
          </button>
          {userMenu && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 45 }} onClick={() => setUserMenu(false)} aria-hidden="true" />
              <div className="dropdown" role="menu">
                <div style={{ padding: '8px 10px 10px', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>
                  <b>{user.full_name}</b>
                  <div className="small muted">@{user.username} · {ROLE_LABEL[user.role]}</div>
                </div>
                <Link href="/account" role="menuitem"><Icon name="user" /> My account</Link>
                <Link href="/account#password" role="menuitem"><Icon name="lock" /> Change password</Link>
                <button type="button" role="menuitem" onClick={logout}><Icon name="logout" /> Sign out</button>
              </div>
            </>
          )}
        </header>
        <main className="content" id="main">
          <PageBoundary resetKey={pathname}>{children}</PageBoundary>
        </main>
      </div>

      <nav className="bottom-nav no-print" aria-label="Quick navigation">
        {tabs.map((t) => (
          <Link key={t.to} href={t.to} className={pathname === t.to ? 'active' : undefined}>
            <Icon name={t.icon} />
            {t.label}
          </Link>
        ))}
      </nav>

      {search && <QuickSearch groups={groups} onClose={() => setSearch(false)} />}
    </div>
  );
}
