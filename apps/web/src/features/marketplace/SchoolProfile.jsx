'use client';

import { useState } from 'react';
import Link from 'next/link';
import { num } from '@/lib/format';
import Icon from '@/components/Icon';
import { Badge } from '@/components/ui';
import MarketNav, { MarketFooter } from './MarketNav';
import { ContactModal, safeHref } from '../Marketplace';
import { SchoolCrest, SchoolPhoto, hostOf, httpsUrl, schoolColor } from './SchoolMedia';

/** 03001234567 / 0300-1234567 / +92 300 1234567 → 923001234567 for wa.me links. */
function whatsappNumber(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (/^03\d{9}$/.test(d)) return `92${d.slice(1)}`;
  if (/^923\d{9}$/.test(d)) return d;
  return null;
}

function Fact({ icon, label, children }) {
  return (
    <div className="sp-fact">
      <span className="sp-fact-icon"><Icon name={icon} /></span>
      <div><span className="k">{label}</span><strong>{children || '—'}</strong></div>
    </div>
  );
}

export default function SchoolProfile({ school }) {
  const [contacting, setContacting] = useState(false);
  const site = safeHref(school.website);
  const wa = whatsappNumber(school.phone);
  const color = schoolColor(school);
  const place = [school.address, school.city, school.province].filter(Boolean).join(', ');
  const claimed = Boolean(school.is_claimed);
  const tel = school.phone ? `tel:${school.phone.replace(/[^\d+]/g, '')}` : null;
  const cover = httpsUrl(school.cover_image_url);
  const photos = (school.gallery || []).filter(httpsUrl);
  const source = httpsUrl(school.source_url) || site;
  const credit = source ? hostOf(source) : '';

  return (
    <div className="mkt-page">
      <MarketNav links={[['/', 'Marketplace'], [`/?city=${encodeURIComponent(school.city)}#directory`, `More in ${school.city}`]]} />

      <main className="sp-main">
        <Link href="/#directory" className="sp-back"><Icon name="chevronleft" size={16} /> Back to all institutions</Link>

        <section className={`sp-hero${cover ? ' has-cover' : ''}`} style={{ '--school': color }}>
          {cover && <SchoolPhoto src={cover} alt={`${school.name} campus`} className="sp-hero-photo" />}
          <span className="sp-hero-glow" aria-hidden="true" />
          <SchoolCrest school={school} className="sp-crest" />
          <div className="sp-hero-text">
            <div className="sp-badges">
              <Badge tone="primary">{school.type}</Badge>
              {school.is_featured ? <Badge tone="success">Featured</Badge> : null}
              {claimed ? (
                <span className="sp-verified"><Icon name="checkcircle" size={14} /> On Taleem360</span>
              ) : (
                <span className="sp-verified sp-listed"><Icon name="globe" size={14} /> Listed from official website</span>
              )}
            </div>
            <h1>{school.name}</h1>
            <p className="sp-place"><Icon name="mappin" size={15} /> {place}</p>
            {school.tagline && <p className="sp-tagline">“{school.tagline}”</p>}
          </div>
          {cover && credit && <span className="photo-credit sp-credit">Photo: {credit}</span>}
        </section>

        <div className="sp-layout">
          <div className="sp-content">
            {school.description && (
              <section className="sp-card">
                <h2>About</h2>
                <p className="sp-about">{school.description}</p>
              </section>
            )}
            {photos.length > 0 && (
              <section className="sp-card">
                <h2>Campus life</h2>
                <div className="sp-gallery">
                  {photos.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="sp-gallery-item">
                      <SchoolPhoto src={url} alt={`${school.name} — campus photo`} />
                    </a>
                  ))}
                </div>
                {credit && <p className="small muted" style={{ marginTop: 10 }}>Photos from {credit}, the institution's official website.</p>}
              </section>
            )}
            <section className="sp-card">
              <h2>At a glance</h2>
              <div className="sp-facts">
                <Fact icon="layers" label="Programs / levels">{school.levels}</Fact>
                <Fact icon="wallet" label="Fee range">{school.fee_range || 'Ask the office'}</Fact>
                <Fact icon="award" label="Affiliation / board">{school.affiliation}</Fact>
                <Fact icon="calendar" label="Established">{school.established}</Fact>
                {school.student_count ? <Fact icon="students" label="Students">{num(school.student_count)}</Fact> : null}
                {school.staff_count ? <Fact icon="staff" label="Teachers & staff">{num(school.staff_count)}</Fact> : null}
                {school.principal_name ? <Fact icon="user" label="Principal / director">{school.principal_name}</Fact> : null}
                <Fact icon="mappin" label="Campus">{place}</Fact>
              </div>
            </section>
          </div>

          <aside className="sp-aside">
            <div className="sp-card sp-contact">
              <h2>Get in touch</h2>
              {claimed ? (
                <>
                  <p className="muted small">Ask about admissions, fees or a campus visit. Your message goes straight to the school's office.</p>
                  <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setContacting(true)}>
                    <Icon name="send" /> Send an inquiry
                  </button>
                </>
              ) : (
                <>
                  <p className="muted small">This institution hasn't joined Taleem360 yet, so contact its office directly for admissions, fees or a campus visit.</p>
                  {tel ? (
                    <a href={tel} className="btn btn-primary btn-lg btn-block"><Icon name="phone" /> Call the office</a>
                  ) : site ? (
                    <a href={site} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-lg btn-block"><Icon name="globe" /> Visit official website</a>
                  ) : null}
                </>
              )}
              <div className="sp-channels">
                {site && <a href={site} target="_blank" rel="noopener noreferrer" className="sp-channel"><Icon name="globe" /><span>Official website<small>{site.replace(/^https?:\/\//, '')}</small></span><Icon name="external" size={15} /></a>}
                {tel && <a href={tel} className="sp-channel"><Icon name="phone" /><span>Call<small>{school.phone}</small></span></a>}
                {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="sp-channel"><Icon name="sms" /><span>WhatsApp<small>{school.phone}</small></span><Icon name="external" size={15} /></a>}
                {school.email && <a href={`mailto:${school.email}`} className="sp-channel"><Icon name="mail" /><span>Email<small>{school.email}</small></span></a>}
              </div>
            </div>
            <div className="sp-card sp-owner">
              <b>Is this your institution?</b>
              {claimed ? (
                <p className="small muted">Sign in to update this profile from <i>Settings</i>, or register a new campus.</p>
              ) : (
                <p className="small muted">
                  This listing was made from public information on {credit || 'your official website'}. Register your campus to claim it, correct it or
                  have it removed, and to receive admission inquiries here.
                </p>
              )}
              <div className="row" style={{ gap: 8, marginTop: 10 }}>
                <Link href="/login" className="btn btn-secondary btn-sm">Sign in</Link>
                <Link href="/signup" className="btn btn-ghost btn-sm">Register</Link>
              </div>
            </div>
          </aside>
        </div>
      </main>
      <MarketFooter />

      {contacting && <ContactModal school={school} onClose={() => setContacting(false)} />}
    </div>
  );
}
