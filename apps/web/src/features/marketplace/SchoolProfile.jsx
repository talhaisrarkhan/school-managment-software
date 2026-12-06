'use client';

import { useState } from 'react';
import Link from 'next/link';
import { initials, num } from '@/lib/format';
import Icon from '@/components/Icon';
import { Badge } from '@/components/ui';
import MarketNav from './MarketNav';
import { ContactModal, safeHref } from '../Marketplace';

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
  const color = /^#[0-9a-f]{6}$/i.test(school.logo_color || '') ? school.logo_color : '#0f5257';
  const place = [school.address, school.city, school.province].filter(Boolean).join(', ');

  return (
    <div className="mkt-page">
      <MarketNav links={[['/', 'Marketplace'], [`/?city=${encodeURIComponent(school.city)}#directory`, `More in ${school.city}`]]} />

      <main className="sp-main">
        <Link href="/#directory" className="sp-back"><Icon name="chevronleft" size={16} /> Back to all institutions</Link>

        <section className="sp-hero" style={{ '--school': color }}>
          <span className="sp-hero-glow" aria-hidden="true" />
          <div className="sp-crest">{school.short_name || initials(school.name)}</div>
          <div className="sp-hero-text">
            <div className="sp-badges">
              <Badge tone="primary">{school.type}</Badge>
              {school.is_featured ? <Badge tone="success">Featured</Badge> : null}
              <span className="sp-verified"><Icon name="checkcircle" size={14} /> Verified by Ilmora</span>
            </div>
            <h1>{school.name}</h1>
            <p className="sp-place"><Icon name="mappin" size={15} /> {place}</p>
            {school.tagline && <p className="sp-tagline">“{school.tagline}”</p>}
          </div>
        </section>

        <div className="sp-layout">
          <div className="sp-content">
            {school.description && (
              <section className="sp-card">
                <h2>About</h2>
                <p className="sp-about">{school.description}</p>
              </section>
            )}
            <section className="sp-card">
              <h2>At a glance</h2>
              <div className="sp-facts">
                <Fact icon="layers" label="Programs / levels">{school.levels}</Fact>
                <Fact icon="wallet" label="Fee range">{school.fee_range || 'Ask the office'}</Fact>
                <Fact icon="award" label="Affiliation / board">{school.affiliation}</Fact>
                <Fact icon="calendar" label="Established">{school.established}</Fact>
                <Fact icon="students" label="Students">{school.student_count ? num(school.student_count) : null}</Fact>
                <Fact icon="staff" label="Teachers & staff">{school.staff_count ? num(school.staff_count) : null}</Fact>
                <Fact icon="user" label="Principal / director">{school.principal_name}</Fact>
                <Fact icon="mappin" label="Campus">{place}</Fact>
              </div>
            </section>
          </div>

          <aside className="sp-aside">
            <div className="sp-card sp-contact">
              <h2>Get in touch</h2>
              <p className="muted small">Ask about admissions, fees or a campus visit. Your message goes straight to the school's office.</p>
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setContacting(true)}>
                <Icon name="send" /> Send an inquiry
              </button>
              <div className="sp-channels">
                {site && <a href={site} target="_blank" rel="noopener noreferrer" className="sp-channel"><Icon name="globe" /><span>Official website<small>{site.replace(/^https?:\/\//, '')}</small></span><Icon name="external" size={15} /></a>}
                {school.phone && <a href={`tel:${school.phone.replace(/[^\d+]/g, '')}`} className="sp-channel"><Icon name="phone" /><span>Call<small>{school.phone}</small></span></a>}
                {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="sp-channel"><Icon name="sms" /><span>WhatsApp<small>{school.phone}</small></span><Icon name="external" size={15} /></a>}
                {school.email && <a href={`mailto:${school.email}`} className="sp-channel"><Icon name="mail" /><span>Email<small>{school.email}</small></span></a>}
              </div>
            </div>
            <div className="sp-card sp-owner">
              <b>Is this your institution?</b>
              <p className="small muted">Sign in to update this profile from <i>Settings</i>, or register a new campus.</p>
              <div className="row" style={{ gap: 8, marginTop: 10 }}>
                <Link href="/login" className="btn btn-secondary btn-sm">Sign in</Link>
                <Link href="/signup" className="btn btn-ghost btn-sm">Register</Link>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {contacting && <ContactModal school={school} onClose={() => setContacting(false)} />}
    </div>
  );
}
