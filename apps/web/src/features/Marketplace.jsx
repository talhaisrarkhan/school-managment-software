'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { get, post } from '../lib/api.js';
import { num } from '../lib/format.js';
import { Badge, Empty, ErrorBox, Field, Loading, Modal, useUi } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import MarketNav from './marketplace/MarketNav.jsx';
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
            Send an admission or general inquiry directly to <b>{school.name}</b> in {school.city} from Ilmora.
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

      <p className="school-desc">{school.tagline || school.description || school.affiliation || 'Educational institution on Ilmora.'}</p>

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
    document.title = 'Ilmora · School & Academy Marketplace';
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
  const showcase = (data?.schools || []).filter((s) => s.cover_image_url).slice(0, 6);

  return (
    <div className="mkt-page">
      <MarketNav links={[['#directory', 'Directory'], ['#cities', 'Cities'], ['#for-schools', 'For Schools & Academies']]} />

      <section className="mkt-hero">
        <div className="mkt-hero-box">
          <div className="mkt-hero-top">
            <div>
              <div className="mkt-pill"><i /> Dual-Nature Education Marketplace &amp; Management OS</div>
              <h1>Discover trusted <strong>schools &amp; academies</strong> by city.</h1>
              <p className="lead">
                Explore schools and academies across Pakistan city-wise, see their campuses, visit their official websites, or contact admissions teams directly — while schools run their entire campus inside one unified OS.
              </p>
            </div>
            <div className="mkt-kpis">
              <div className="mkt-kpi">
                <div className="num-val">{num(stats.totalInstitutions ?? 0)}</div>
                <div className="lbl">Institutions listed</div>
              </div>
              <div className="mkt-kpi">
                <div className="num-val">{num(stats.totalCities ?? 0)}</div>
                <div className="lbl">Cities covered</div>
              </div>
              <div className="mkt-kpi">
                <div className="num-val">{num(stats.totalStudents ?? 0)}</div>
                <div className="lbl">Students on network</div>
              </div>
              <div className="mkt-kpi">
                <div className="num-val">{num(stats.totalStaff ?? 0)}</div>
                <div className="lbl">Teachers &amp; staff</div>
              </div>
            </div>
          </div>

          <div className="mkt-search-bar" role="search">
            <div className="mkt-search-field">
              <Icon name="search" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search school, academy, board (BISE / Cambridge), or program…"
                aria-label="Search schools and academies"
              />
            </div>
            <div className="mkt-search-field">
              <Icon name="mappin" />
              <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Filter by city">
                <option value="All">All Cities ({stats.totalInstitutions ?? 0})</option>
                {cities.map((c) => (
                  <option key={c.city} value={c.city}>{c.city} ({c.count})</option>
                ))}
              </select>
            </div>
            <div className="mkt-search-field">
              <Icon name="layers" />
              <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by institution type">
                {TYPES.map((t) => <option key={t} value={t}>{t === 'All' ? 'All Institution Types' : t}</option>)}
              </select>
            </div>
            {(city !== 'All' || type !== 'All' || q) ? (
              <button type="button" className="btn btn-secondary" onClick={() => { setCity('All'); setType('All'); setQ(''); }}>Reset</button>
            ) : (
              <a href="#directory" className="btn btn-success"><Icon name="compass" /> Explore</a>
            )}
          </div>
        </div>

        {showcase.length > 0 && (
          <div className="mkt-showcase" aria-label="Institutions on Ilmora">
            {showcase.map((s) => (
              <Link key={s.id} href={`/schools/${s.slug}`} className="mkt-shot" style={{ '--school': schoolColor(s) }}>
                <SchoolPhoto src={s.cover_image_url} alt={`${s.name} campus`} />
                <span className="mkt-shot-text">
                  <b>{s.short_name || s.name}</b>
                  <small>{s.city}{s.established ? ` · since ${s.established}` : ''}</small>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <main className="mkt-main" id="directory">
        <div id="cities" className="mkt-city-strip" aria-label="City filter">
          <button type="button" className={`mkt-city-chip${city === 'All' ? ' active' : ''}`} onClick={() => setCity('All')}>
            All Cities <span className="cnt">{stats.totalInstitutions ?? 0}</span>
          </button>
          {cities.map((c) => (
            <button key={c.city} type="button" className={`mkt-city-chip${city.toLowerCase() === c.city.toLowerCase() ? ' active' : ''}`} onClick={() => setCity(c.city)}>
              {c.city} <span className="cnt">{c.count}</span>
            </button>
          ))}
        </div>

        <div className="row between" style={{ marginBottom: 22 }}>
          <div className="chip-group" aria-label="Type filter">
            {TYPES.map((t) => (
              <button key={t} type="button" className={`chip${type === t ? ' active' : ''}`} onClick={() => setType(t)}>
                {t}
              </button>
            ))}
          </div>
          <div className="small muted">
            Showing <b>{filtered.length}</b> {filtered.length === 1 ? 'institution' : 'institutions'}
            {city !== 'All' ? ` in ${city}` : ` across ${groupedByCity.length} ${groupedByCity.length === 1 ? 'city' : 'cities'}`}
          </div>
        </div>

        {error && <div style={{ marginBottom: 18 }}><ErrorBox error={error} /></div>}
        {loading ? <Loading label="Loading schools & academies…" /> : !filtered.length ? (
          <div className="card">
            <Empty icon="building" title="No matching institutions found">
              Try clearing your search or choosing another city.
            </Empty>
          </div>
        ) : (
          groupedByCity.map(([cityName, schools]) => (
            <section className="mkt-city-section" key={cityName}>
              <div className="mkt-city-header">
                <div>
                  <h2>
                    <span className="city-pin"><Icon name="mappin" size={18} /></span>
                    {cityName}
                    <Badge tone="neutral">{schools.length} {schools.length === 1 ? 'institution' : 'institutions'}</Badge>
                  </h2>
                </div>
                {city === 'All' && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCity(cityName)}>
                    Focus {cityName} <Icon name="arrowright" size={14} />
                  </button>
                )}
              </div>
              <div className="mkt-grid">
                {schools.map((s) => (
                  <SchoolCard key={s.id} school={s} onInspect={setInspecting} onContact={setContacting} />
                ))}
              </div>
            </section>
          ))
        )}

        <section className="mkt-dual-banner" id="for-schools">
          <div>
            <Badge tone="primary">For Schools, Colleges &amp; Academies</Badge>
            <h2 style={{ marginTop: 10 }}>Bring your campus online &amp; get discovered city-wise</h2>
            <p>
              Submit a registration request in two minutes. Once approved by the Ilmora Superadmin, your institution goes live on this marketplace and receives full access to Campus OS.
            </p>
            <div className="mkt-dual-points">
              <span><Icon name="checkcircle" size={14} /> City-wise marketplace listing</span>
              <span><Icon name="checkcircle" size={14} /> Admissions, attendance &amp; SMS</span>
              <span><Icon name="checkcircle" size={14} /> 1Bill / Kuickpay fee challans</span>
              <span><Icon name="checkcircle" size={14} /> Parent &amp; student portal</span>
            </div>
          </div>
          <div className="stack" style={{ gap: 10 }}>
            <Link href="/signup" className="btn btn-primary btn-lg"><Icon name="building" /> Register Your Institution</Link>
            <Link href="/login" className="btn btn-secondary"><Icon name="key" /> Existing Campus Sign In</Link>
          </div>
        </section>
      </main>

      <footer className="mkt-footer">
        <div className="mkt-footer-inner">
          <div><b style={{ color: 'var(--text)' }}>Ilmora</b> — Dual-Nature School Marketplace &amp; Campus Management System</div>
          <div className="row" style={{ gap: 16 }}>
            <Link href="/signup">Register School / Academy</Link>
            <Link href="/login">Portal Sign In</Link>
          </div>
        </div>
      </footer>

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
