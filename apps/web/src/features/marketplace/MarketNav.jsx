'use client';

import Link from 'next/link';
import { homeFor, useAuth } from '@/lib/auth';
import Icon from '@/components/Icon';

/** Top bar shared by the public marketplace pages. `links` are [href, label] pairs. */
export default function MarketNav({ links = [] }) {
  const { status, user } = useAuth();
  return (
    <div className="mkt-nav-wrap">
      <header className="mkt-nav">
        <Link href="/" className="mkt-brand">
          <img src="/icon.svg" alt="" width="40" height="40" />
          <div>
            <div className="mkt-brand-name">Ilm<span>ora</span></div>
            <div className="mkt-brand-tag">School Marketplace &amp; Campus OS</div>
          </div>
        </Link>
        <nav className="mkt-nav-links" aria-label="Marketplace navigation">
          {links.map(([href, label]) => (href.startsWith('#') ? <a key={href} href={href}>{label}</a> : <Link key={href} href={href}>{label}</Link>))}
        </nav>
        <div className="mkt-nav-actions">
          <Link href="/signup" className="btn btn-soft btn-sm hide-sm"><Icon name="building" /> Register School</Link>
          {status === 'ready' && user ? (
            <Link href={homeFor(user.role)} className="btn btn-primary btn-sm"><Icon name="dashboard" /> Open Portal</Link>
          ) : (
            <Link href="/login" className="btn btn-primary btn-sm"><Icon name="key" /> Portal Sign In</Link>
          )}
        </div>
      </header>
    </div>
  );
}
