'use client';

import Link from 'next/link';
import { homeFor, useAuth } from '@/lib/auth';
import ThemeMenu from '@/components/ThemeMenu';

/** Floating glass nav shared by the public pages. `links` are [href, label] pairs. */
export default function MarketNav({ links = [] }) {
  const { status, user } = useAuth();
  return (
    <div className="mkt-nav-wrap">
      <header className="mkt-nav">
        <Link href="/" className="mkt-brand" aria-label="Taleem360 home">
          <img src="/icon.svg" alt="" width="30" height="30" />
          <span className="mkt-brand-name">Taleem360</span>
        </Link>
        <nav className="mkt-nav-links" aria-label="Marketplace navigation">
          {links.map(([href, label]) => (href.startsWith('#') ? <a key={href} href={href}>{label}</a> : <Link key={href} href={href}>{label}</Link>))}
        </nav>
        <div className="mkt-nav-actions">
          <ThemeMenu />
          <Link href="/signup" className="btn btn-ghost btn-sm hide-sm">Register</Link>
          {status === 'ready' && user ? (
            <Link href={homeFor(user.role)} className="btn btn-primary btn-sm">Open portal</Link>
          ) : (
            <Link href="/login" className="btn btn-primary btn-sm">Sign in</Link>
          )}
        </div>
      </header>
    </div>
  );
}

/** Rounded footer panel for the public pages. */
export function MarketFooter() {
  return (
    <footer className="mkt-footer">
      <div className="mkt-footer-grid">
        <div className="mkt-footer-brand">
          <div className="row" style={{ gap: 10 }}>
            <img src="/icon.svg" alt="" width="30" height="30" />
            <b>Taleem360</b>
          </div>
          <p className="cn-mono">School &amp; academy marketplace, and the campus system schools run on.</p>
        </div>
        <div className="mkt-footer-cols">
          <div>
            <div className="mkt-footer-head">Families</div>
            <Link href="/#directory">Directory</Link>
            <Link href="/#about">About Taleem360</Link>
          </div>
          <div>
            <div className="mkt-footer-head">Schools</div>
            <Link href="/signup">Register</Link>
            <Link href="/login">Campus sign in</Link>
          </div>
          <div>
            <div className="mkt-footer-head">Platform</div>
            <Link href="/#for-schools">Campus system</Link>
            <Link href="/download">Download the apps</Link>
            <Link href="/login">Superadmin</Link>
          </div>
        </div>
      </div>
      <div className="mkt-footer-legal">
        <span>Taleem360 · {new Date().getFullYear()}</span>
        <span>Listings from official websites are credited to their source</span>
      </div>
    </footer>
  );
}
