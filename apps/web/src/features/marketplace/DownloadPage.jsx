'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Icon from '@/components/Icon';
import MarketNav, { MarketFooter } from './MarketNav';
import { BUILDS, IOS_STEPS, WEB_STEPS, guessOs, missingMessage } from '@/lib/app-files';
import { useCnReveal, TypeEyebrow } from '@/lib/cn-motion';

/**
 * /download: the Taleem360 apps for Windows, macOS, Linux and Android (the website in its own window, built by
 * apps/flutter), the iPhone home-screen app, and the web app. The visitor's own system is highlighted.
 */
export default function DownloadPage() {
  const params = useSearchParams();
  const [mine, setMine] = useState(null);
  useEffect(() => { setMine(guessOs(navigator.userAgent, navigator.maxTouchPoints || 0)); }, []);
  useCnReveal([mine]);

  const missingOs = params.get('missing');
  const missing = params.has('missing') ? missingMessage(missingOs, params.get('reason')) : null;
  const ordered = [...BUILDS].sort((a, b) => (b.os === mine) - (a.os === mine));

  return (
    <div className="mkt-page">
      <MarketNav links={[['/', 'Marketplace'], ['/#for-schools', 'For schools'], ['/download', 'Apps']]} />

      <section className="mkt-hero dl-hero">
        <span className="cn-grain" aria-hidden="true" />
        <span className="mkt-hero-glow" aria-hidden="true" />
        <div className="mkt-hero-inner">
          <TypeEyebrow text="Windows · macOS · Linux · Android · iPhone" />
          <h1 className="cn-display-xl cn-reveal" style={{ '--d': '80ms' }}>
            Taleem360 <span className="dl-muted">for your computer and phone</span>
          </h1>
          <p className="cn-mono cn-reveal mkt-hero-lead" style={{ '--d': '160ms' }}>
            The same school, the same accounts and the same data as the website, in an app of its own. Sign in once and keep working.
          </p>
        </div>
      </section>

      <main className="dl-main">
        {missing && (
          <div className="dl-alert" role="alert">
            <Icon name="alert" /> <span>{missing}</span>
          </div>
        )}

        <div className="dl-grid">
          {ordered.map((b, i) => (
            <article key={b.os} className={`dl-card cn-reveal${b.os === mine ? ' is-mine' : ''}`} style={{ '--d': `${i * 70}ms` }}>
              <header className="dl-card-head">
                <span className="dl-card-icon"><Icon name={b.kind === 'mobile' ? 'smartphone' : 'laptop'} /></span>
                <div>
                  <h2>{b.os}</h2>
                  <p className="cn-mono">{b.note}</p>
                </div>
                {b.os === mine && <span className="dl-badge">{b.kind === 'mobile' ? 'Your phone' : 'Your computer'}</span>}
              </header>
              <ol className="dl-steps">
                {b.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
              <div className="dl-card-foot">
                <a className="btn btn-primary dl-btn" href={`/download/${b.file}`} download>
                  <Icon name="download" /> Download for {b.os}
                </a>
                <span className="dl-file cn-mono">{b.file}</span>
                {b.alt && <a className="dl-alt cn-mono" href={`/download/${b.alt.file}`} download>{b.alt.label} →</a>}
              </div>
            </article>
          ))}

          <article className={`dl-card cn-reveal${mine === 'iPhone' ? ' is-mine' : ''}`}>
            <header className="dl-card-head">
              <span className="dl-card-icon"><Icon name="smartphone" /></span>
              <div>
                <h2>iPhone &amp; iPad</h2>
                <p className="cn-mono">iOS / iPadOS 16 or later, in Safari</p>
              </div>
              {mine === 'iPhone' && <span className="dl-badge">Your phone</span>}
            </header>
            <ol className="dl-steps">
              {IOS_STEPS.map((s) => <li key={s}>{s}</li>)}
            </ol>
            <div className="dl-card-foot">
              <Link className="btn btn-primary dl-btn" href="/login"><Icon name="arrowright" /> Open Taleem360</Link>
              <span className="dl-file cn-mono">No download needed</span>
            </div>
          </article>

          <article className="dl-card cn-reveal">
            <header className="dl-card-head">
              <span className="dl-card-icon"><Icon name="globe" /></span>
              <div>
                <h2>Web app</h2>
                <p className="cn-mono">Chrome, Edge, Firefox or Safari, on any device</p>
              </div>
            </header>
            <ol className="dl-steps">
              {WEB_STEPS.map((s) => <li key={s}>{s}</li>)}
            </ol>
            <div className="dl-card-foot">
              <Link className="btn btn-primary dl-btn" href="/login"><Icon name="arrowright" /> Sign in on the web</Link>
              <span className="dl-file cn-mono">Always the latest version</span>
            </div>
          </article>
        </div>

        <p className="dl-note cn-mono">
          The apps are free and update themselves: each one checks for a new version when it starts. They are not yet signed with a
          paid Apple or Microsoft certificate, which is why your system may ask you to confirm the first time you open them.
        </p>
      </main>

      <MarketFooter />
    </div>
  );
}
