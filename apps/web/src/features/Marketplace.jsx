'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { get, post } from '../lib/api.js';
import { num } from '../lib/format.js';
import { Badge, Empty, ErrorBox, Field, Loading, Modal, useUi } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import MarketNav, { MarketFooter } from './marketplace/MarketNav.jsx';
import { ScrollWords, TypeEyebrow, useCnReveal } from '../lib/cn-motion.js';
import { SchoolCrest, SchoolPhoto, hostOf, schoolColor } from './marketplace/SchoolMedia.jsx';

const TYPES = ['All', 'School', 'Academy', 'College', 'School & College', 'Coaching Center'];

export function safeHref(url) {
  if (!url) return null;
  const trimmed = String(url).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  return `https://${trimmed}`;
}

export function ContactModal({ school, onClose }) {
  const { toast } = useUi();
  const [form, setForm] = useState({ sender_name: '', sender_phone: '', sender_email: '', program_sought: '', message: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({}); setError(null);
    try {
      await post(`/public/marketplace/${school.id}/contact`, form);
      setSent(true);
      toast(`Message sent to ${school.name}.`);
    } catch (err) {
      setErrors(err.details || {});
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={sent ? 'Inquiry delivered' : `Contact ${school.name}`}
      onClose={onClose}
      footer={sent ? (
        <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
      ) : (
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="contact-school-form" className="btn btn-primary" disabled={busy}>
            <Icon name="send" /> {busy ? 'Sending…' : 'Send inquiry'}
          </button>
        </>
      )}
    >
      {sent ? (
        <div className="center" style={{ padding: '16px 8px' }}>
          <div style={{ width: 52, height: 52, borderRadius: 16, background: 'var(--color-accent-100)', color: 'var(--color-accent-700)', display: 'grid', placeItems: 'center', margin: '0 auto 12px' }}>
            <Icon name="checkcircle" size={26} />
          </div>
          <h3>Your message is on its way</h3>
          <p className="muted" style={{ marginTop: 6 }}>
            <b>{school.name}</b> ({school.city}) has received your inquiry. They can reach you back at <b>{form.sender_phone}</b>.
          </p>
        </div>
      ) : (
        <form id="contact-school-form" onSubmit={submit}>
          <p className="muted small" style={{ marginBottom: 14 }}>
            Send an admission or general inquiry directly to <b>{school.name}</b> in {school.city} from Taleem360.
          </p>
          {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}
          <div className="form-grid">
            <Field label="Your name" required error={errors.sender_name}>
              <input value={form.sender_name} onChange={(e) => setForm({ ...form, sender_name: e.target.value })} placeholder="e.g. Ali Raza" required />
            </Field>
            <Field label="Phone / WhatsApp" required error={errors.sender_phone}>
              <input value={form.sender_phone} onChange={(e) => setForm({ ...form, sender_phone: e.target.value })} placeholder="0300-1234567" required />
            </Field>
            <Field label="Email (optional)" error={errors.sender_email}>
              <input type="email" value={form.sender_email} onChange={(e) => setForm({ ...form, sender_email: e.target.value })} placeholder="you@example.com" />
            </Field>
            <Field label="Class / Program sought" error={errors.program_sought}>
              <input value={form.program_sought} onChange={(e) => setForm({ ...form, program_sought: e.target.value })} placeholder="e.g. Class 9, FSc, MDCAT" />
            </Field>
            <Field label="Message" required error={errors.message} className="full">
              <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Ask about admissions, fee structure, timings, or campus visit…" required />
            </Field>
          </div>
        </form>
      )}
    </Modal>
  );
}

function SchoolDetailModal({ school, onClose, onContact }) {
  const site = safeHref(school.website);
  return (
    <Modal
      title={school.name}
      size="lg"
      onClose={onClose}
      footer={(
        <>
          {site && (
            <a href={site} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
              <Icon name="external" /> Visit official site
            </a>
          )}
          {school.is_claimed ? (
            <button type="button" className="btn btn-primary" onClick={() => { onClose(); onContact(school); }}>
              <Icon name="send" /> Contact institution
            </button>
          ) : (
            <Link href={`/schools/${school.slug}`} className="btn btn-primary"><Icon name="arrowright" /> Full profile</Link>
          )}
        </>
      )}
    >
      <div className="row" style={{ gap: 16, marginBottom: 18 }}>
        <SchoolCrest school={school} className="school-crest school-crest-lg" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="row" style={{ gap: 8 }}>
            <Badge tone="primary">{school.type}</Badge>
            <Badge tone="neutral">{school.city}{school.province ? `, ${school.province}` : ''}</Badge>
            {school.is_featured ? <Badge tone="success">Featured</Badge> : null}
          </div>
          {school.tagline && <p className="muted" style={{ marginTop: 6 }}>{school.tagline}</p>}
        </div>
      </div>

      {school.description && (
        <p style={{ marginBottom: 18, lineHeight: 1.65, color: 'var(--text-soft)' }}>{school.description}</p>
      )}

      <div className="school-facts" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', padding: 16, marginBottom: 16 }}>
        <div><span className="k">Programs / Levels</span><strong>{school.levels || '—'}</strong></div>
        <div><span className="k">Fee range</span><strong>{school.fee_range || 'Contact office'}</strong></div>
        <div><span className="k">Students enrolled</span><strong>{num(school.student_count)}</strong></div>
        <div><span className="k">Faculty &amp; staff</span><strong>{num(school.staff_count)}</strong></div>
        <div><span className="k">Affiliation / Board</span><strong>{school.affiliation || '—'}</strong></div>
        <div><span className="k">Principal / Director</span><strong>{school.principal_name || '—'}</strong></div>
        <div><span className="k">Established</span><strong>{school.established || '—'}</strong></div>
        <div><span className="k">Phone</span><strong>{school.phone || '—'}</strong></div>
        <div style={{ gridColumn: '1 / -1' }}><span className="k">Campus Address</span><strong>{[school.address, school.city, school.province].filter(Boolean).join(', ')}</strong></div>
      </div>
    </Modal>
  );
}

function SchoolCard({ school, onInspect, onContact }) {
  const site = safeHref(school.website);
  const tel = school.phone ? `tel:${school.phone.replace(/[^\d+]/g, '')}` : null;
  return (
    <article className="school-card">
      <Link href={`/schools/${school.slug}`} className="school-card-cover" style={{ '--school': schoolColor(school) }} tabIndex={-1} aria-hidden="true">
        <SchoolPhoto src={school.cover_image_url} alt="" />
        {!school.is_claimed && school.cover_image_url && <span className="photo-credit">Photo: {hostOf(school.source_url || school.website)}</span>}
      </Link>
      <div className="school-card-head">
        <SchoolCrest school={school} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3><Link href={`/schools/${school.slug}`} className="school-link">{school.name}</Link></h3>
          <div className="small muted" style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3 }}>
            <Icon name="mappin" size={13} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {[school.address, school.city].filter(Boolean).join(', ')}
            </span>
          </div>
        </div>
      </div>

      <div className="school-meta">
        <Badge tone="primary">{school.type}</Badge>
        {school.is_featured ? <Badge tone="success">Featured</Badge> : null}
        {school.established && <Badge tone="neutral">Est. {school.established}</Badge>}
        {!school.is_claimed && <Badge tone="neutral">Listed from official site</Badge>}
      </div>

      <p className="school-desc">{school.tagline || school.description || school.affiliation || 'Educational institution on Taleem360.'}</p>

      <div className="school-facts">
        <div>
          <span className="k">Programs</span>
          <strong title={school.levels || ''}>{school.levels || 'All grades'}</strong>
        </div>
        <div>
          <span className="k">Fee range</span>
          <strong title={school.fee_range || ''}>{school.fee_range || 'On inquiry'}</strong>
        </div>
        <div>
          <span className="k">{school.student_count ? 'Students' : 'Phone'}</span>
          <strong>{school.student_count ? num(school.student_count) : (school.phone || 'See website')}</strong>
        </div>
        <div>
          <span className="k">Affiliation</span>
          <strong title={school.affiliation || ''}>{school.affiliation || 'Board / Private'}</strong>
        </div>
      </div>

      <div className="school-actions">
        {site ? (
          <a href={site} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
            <Icon name="external" /> Official site
          </a>
        ) : (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onInspect(school)}>
            <Icon name="eye" /> Profile
          </button>
        )}
        {school.is_claimed ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onContact(school)}>
            <Icon name="send" /> Contact
          </button>
        ) : tel ? (
          <a href={tel} className="btn btn-primary btn-sm"><Icon name="phone" /> Call</a>
        ) : (
          <Link href={`/schools/${school.slug}`} className="btn btn-primary btn-sm"><Icon name="eye" /> Profile</Link>
        )}
        <Link href={`/schools/${school.slug}`} className="btn btn-ghost btn-sm btn-icon" title="Full profile" aria-label={`View profile for ${school.name}`}>
          <Icon name="arrowright" />
        </Link>
      </div>
    </article>
  );
}

export default function Marketplace() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [city, setCity] = useState('All');
  const [type, setType] = useState('All');
  const [q, setQ] = useState('');
  const [inspecting, setInspecting] = useState(null);
  const [contacting, setContacting] = useState(null);

  // Deep links such as /?city=Lahore (used by school profile pages) preselect a city.
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get('city');
    if (c) setCity(c);
  }, []);

  useEffect(() => {
    document.title = 'Taleem360 · School & Academy Marketplace';
    let alive = true;
    setLoading(true);
    get('/public/marketplace')
      .then((res) => { if (alive) { setData(res); setError(null); } })
      .catch((err) => { if (alive) setError(err); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    const list = data?.schools || [];
    const needle = q.trim().toLowerCase();
    return list.filter((s) => {
      if (city !== 'All' && s.city.toLowerCase() !== city.toLowerCase()) return false;
      if (type !== 'All' && s.type !== type) return false;
      if (!needle) return true;
      return [s.name, s.city, s.address, s.levels, s.affiliation, s.tagline, s.type]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(needle));
    });
  }, [data, city, type, q]);

  const groupedByCity = useMemo(() => {
    const map = new Map();
    for (const s of filtered) {
      const list = map.get(s.city) || [];
      list.push(s);
      map.set(s.city, list);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [filtered]);

  const stats = data?.stats || {};
  const cities = data?.cities || [];
  const showcase = (data?.schools || []).filter((s) => s.cover_image_url).slice(0, 7);
  useCnReveal([loading, city, type, q]);

  return (
    <div className="mkt-page">
      <MarketNav links={[['#directory', 'Directory'], ['#about', 'About'], ['#for-schools', 'For schools'], ['/download', 'Apps']]} />

      <section className="mkt-hero">
        <span className="cn-grain" aria-hidden="true" />
        <span className="mkt-hero-glow" aria-hidden="true" />
        <div className="mkt-hero-inner">
          <TypeEyebrow text="School & academy marketplace" />
          <h1 className="cn-display-xl cn-reveal" style={{ '--d': '80ms' }}>Find the right school,<br />city by city</h1>
          <p className="cn-mono cn-reveal mkt-hero-lead" style={{ '--d': '160ms' }}>
            See campuses, compare programmes and contact admissions directly, while schools run their whole campus on Taleem360.
          </p>

          <div className="mkt-search-bar cn-reveal" role="search" style={{ '--d': '240ms' }}>
            <div className="mkt-search-field grow">
              <Icon name="search" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search school, board or programme"
                aria-label="Search schools and academies"
              />
            </div>
            <div className="mkt-search-field">
              <Icon name="mappin" />
              <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Filter by city">
                <option value="All">All cities</option>
                {cities.map((c) => (
                  <option key={c.city} value={c.city}>{c.city} ({c.count})</option>
                ))}
              </select>
            </div>
            <a href="#directory" className="btn btn-primary mkt-search-go">Explore</a>
          </div>

          <div className="mkt-hero-ctas cn-reveal" style={{ '--d': '320ms' }}>
            <Link href="/signup" className="btn btn-ghost">Register your school <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <dl className="mkt-stats">
          <div><dt>Institutions</dt><dd>{num(stats.totalInstitutions ?? 0)}</dd></div>
          <div><dt>Cities</dt><dd>{num(stats.totalCities ?? 0)}</dd></div>
          <div><dt>Types</dt><dd>{num((data?.types || []).length)}</dd></div>
        </dl>
      </section>

      {showcase.length > 0 && (
        <section className="mkt-showcase" aria-label="Campuses on Taleem360">
          {showcase.map((s) => (
            <Link key={s.id} href={`/schools/${s.slug}`} className="mkt-shot" style={{ '--school': schoolColor(s) }}>
              <SchoolPhoto src={s.cover_image_url} alt={`${s.name} campus`} />
              <span className="mkt-shot-text">
                <b>{s.short_name || s.name}</b>
                <small>{s.city}{s.established ? ` · ${s.established}` : ''}</small>
              </span>
            </Link>
          ))}
        </section>
      )}

      <section className="mkt-statement" id="about">
        <div>
          <TypeEyebrow text="What is Taleem360" />
          <ScrollWords as="h2" className="cn-h1" text="A marketplace for families and an operating system for schools, in one place" />
        </div>
        <p className="cn-mono cn-reveal" style={{ '--d': '120ms' }}>
          Families browse institutions city-wise, open their official sites or message admissions. Schools that join run admissions,
          attendance, exams, fees and payroll in the same system, and their profile stays current on its own.
        </p>
      </section>

      <main className="mkt-main" id="directory">
        <div className="mkt-dir-head">
          <div>
            <TypeEyebrow text="Directory" />
            <h2 className="cn-h1" style={{ marginTop: 14 }}>
              {city === 'All' ? 'All institutions' : city} <span className="cn-text-muted">{filtered.length}</span>
            </h2>
          </div>
          <div className="mkt-filters">
            <div className="mkt-segment" id="cities" aria-label="City filter">
              <button type="button" aria-pressed={city === 'All'} onClick={() => setCity('All')}>All cities</button>
              {cities.map((c) => (
                <button key={c.city} type="button" aria-pressed={city.toLowerCase() === c.city.toLowerCase()} onClick={() => setCity(c.city)}>
                  {c.city} <span>{c.count}</span>
                </button>
              ))}
            </div>
            <div className="mkt-segment" aria-label="Type filter">
              {TYPES.map((t) => (
                <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)}>{t === 'All' ? 'All types' : t}</button>
              ))}
            </div>
          </div>
        </div>

        {error && <div style={{ marginBottom: 18 }}><ErrorBox error={error} /></div>}
        {loading ? <Loading label="Loading schools & academies…" /> : !filtered.length ? (
          <div className="card">
            <Empty icon="building" title="No matching institutions">
              Try clearing your search or choosing another city.
            </Empty>
          </div>
        ) : (
          groupedByCity.map(([cityName, schools]) => (
            <section className="mkt-city-section" key={cityName}>
              <div className="mkt-city-header">
                <h3>{cityName}</h3>
                <span className="cn-mono">{schools.length} {schools.length === 1 ? 'institution' : 'institutions'}</span>
              </div>
              <div className="mkt-grid" data-stagger="70">
                {schools.map((s) => (
                  <SchoolCard key={s.id} school={s} onInspect={setInspecting} onContact={setContacting} />
                ))}
              </div>
            </section>
          ))
        )}
      </main>

      <section className="mkt-dual-banner" id="for-schools">
        <span className="cn-grain" aria-hidden="true" />
        <div className="mkt-dual-inner">
          <TypeEyebrow text="For schools" />
          <h2 className="cn-display-m" style={{ marginTop: 18 }}>Run your campus</h2>
          <p className="cn-mono">
            Send a registration request in two minutes. Once the Taleem360 team approves it, your institution is listed here and your staff get the full campus system.
          </p>
          <div className="mkt-dual-points">
            <span>City-wise listing</span>
            <span>Admissions &amp; attendance</span>
            <span>Fee challans</span>
            <span>Parent &amp; student portal</span>
          </div>
          <div className="row" style={{ justifyContent: 'center', gap: 8, marginTop: 36 }}>
            <Link href="/signup" className="btn btn-primary btn-lg">Register your institution</Link>
            <Link href="/login" className="btn btn-ghost btn-lg">Campus sign in <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </section>

      <MarketFooter />

      {inspecting && (
        <SchoolDetailModal
          school={inspecting}
          onClose={() => setInspecting(null)}
          onContact={(s) => setContacting(s)}
        />
      )}
      {contacting && <ContactModal school={contacting} onClose={() => setContacting(null)} />}
    </div>
  );
}
