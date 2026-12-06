'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { post } from '../lib/api.js';
import { Badge, Card, ErrorBox, Field, useUi } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';

const TYPES = ['School', 'Academy', 'College', 'School & College', 'Coaching Center'];
const PROVINCES = ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad (ICT)', 'Gilgit-Baltistan', 'Azad Kashmir'];
const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Gujranwala', 'Sialkot', 'Bahawalpur', 'Abbottabad', 'Hyderabad'];
const COLORS = ['#0f5257', '#1d4ed8', '#065f46', '#7c2d12', '#b45309', '#4338ca', '#115e59'];

export default function SchoolSignup() {
  const { toast } = useUi();
  const [form, setForm] = useState({
    name: '',
    short_name: '',
    type: 'School',
    city: '',
    province: 'Punjab',
    address: '',
    phone: '',
    email: '',
    website: '',
    principal_name: '',
    affiliation: '',
    emis_code: '',
    established: '',
    levels: '',
    fee_range: '',
    student_count: '',
    staff_count: '',
    tagline: '',
    description: '',
    logo_color: '#0f5257',
    admin_name: '',
    admin_username: '',
    admin_phone: '',
    admin_email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(null);

  useEffect(() => {
    document.title = 'Register Your School or Academy · Ilmora';
  }, []);

  const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setErrors({});
    setError(null);

    if (form.password !== form.confirmPassword) {
      setErrors({ confirmPassword: 'Passwords do not match.' });
      return;
    }

    setBusy(true);
    try {
      const { confirmPassword: _c, ...payload } = form;
      const out = await post('/public/schools/register', {
        ...payload,
        student_count: payload.student_count ? Number(payload.student_count) : 0,
        staff_count: payload.staff_count ? Number(payload.staff_count) : 0,
      });
      setSubmitted({ ...out, admin_username: form.admin_username, city: form.city, type: form.type });
      toast('Registration request sent to Superadmin.');
    } catch (err) {
      setErrors(err.details || {});
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mkt-page">
      <div className="mkt-nav-wrap">
        <header className="mkt-nav">
          <Link href="/" className="mkt-brand">
            <img src="/icon.svg" alt="" width="40" height="40" />
            <div>
              <div className="mkt-brand-name">Ilm<span>ora</span></div>
              <div className="mkt-brand-tag">School Marketplace &amp; Campus OS</div>
            </div>
          </Link>
          <div className="mkt-nav-actions">
            <Link href="/" className="btn btn-ghost btn-sm"><Icon name="compass" /> Marketplace</Link>
            <Link href="/login" className="btn btn-primary btn-sm"><Icon name="key" /> Sign In</Link>
          </div>
        </header>
      </div>

      <div className="signup-wrap">
        <aside className="signup-aside">
          <div className="mkt-pill"><i /> Institution Onboarding</div>
          <h1>Join the Ilmora Network</h1>
          <p>
            Submit your school, college, or academy registration request. Once approved by our Superadmin, your institution goes live on the city-wise Marketplace and unlocks Campus OS.
          </p>
          <ul className="signup-steps">
            <li>
              <b>1</b>
              <div>
                <strong>Submit Institution Request</strong>
                <span className="sub">Share campus details, city, official website, and choose your admin login username.</span>
              </div>
            </li>
            <li>
              <b>2</b>
              <div>
                <strong>Superadmin Verification &amp; Approval</strong>
                <span className="sub">Our Superadmin reviews your request from the platform console and activates your institution.</span>
              </div>
            </li>
            <li>
              <b>3</b>
              <div>
                <strong>Go Live on Marketplace &amp; Campus OS</strong>
                <span className="sub">Families discover you city-wise and contact you directly, while your team runs admissions, fees, attendance, and exams.</span>
              </div>
            </li>
          </ul>
          <div className="divider" style={{ background: 'rgba(255,255,255,0.16)' }} />
          <p className="small" style={{ color: 'var(--color-primary-200)' }}>
            Already approved? <Link href="/login" style={{ color: 'var(--lime)', fontWeight: 700 }}>Sign in to your portal →</Link>
          </p>
        </aside>

        <main>
          {submitted ? (
            <Card>
              <div className="center" style={{ padding: '24px 12px' }}>
                <div style={{ width: 64, height: 64, borderRadius: 20, background: 'var(--color-accent-100)', color: 'var(--color-accent-700)', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
                  <Icon name="checkcircle" size={32} />
                </div>
                <Badge tone="warning" dot>Pending Superadmin Approval</Badge>
                <h2 style={{ fontSize: 26, marginTop: 12 }}>Registration Request Received!</h2>
                <p className="muted" style={{ maxWidth: 520, margin: '8px auto 0' }}>
                  Thank you for registering <b>{submitted.name}</b> ({submitted.city}). Your application is now in the Superadmin approval queue.
                </p>
                <div className="school-facts" style={{ maxWidth: 460, margin: '20px auto', textAlign: 'left' }}>
                  <div><span className="k">Institution</span><strong>{submitted.name}</strong></div>
                  <div><span className="k">Type &amp; City</span><strong>{submitted.type} · {submitted.city}</strong></div>
                  <div><span className="k">Admin Username</span><strong className="mono">{submitted.admin_username}</strong></div>
                  <div><span className="k">Current Status</span><strong>Pending Review</strong></div>
                </div>
                <div className="row" style={{ justifyContent: 'center', marginTop: 22 }}>
                  <Link href="/" className="btn btn-primary"><Icon name="compass" /> Back to Marketplace</Link>
                  <Link href="/login" className="btn btn-secondary"><Icon name="key" /> Go to Sign In</Link>
                </div>
              </div>
            </Card>
          ) : (
            <Card title="School / Academy Registration Request" sub="Complete all required fields below to apply for approval">
              {error && <div style={{ marginBottom: 16 }}><ErrorBox error={error} /></div>}
              <form onSubmit={submit}>
                <fieldset>
                  <legend>1. Institution Profile</legend>
                  <div className="form-grid">
                    <Field label="Institution Name" required error={errors.name} className="full">
                      <input value={form.name} onChange={set('name')} placeholder="e.g. Crescent Science Academy" required />
                    </Field>
                    <Field label="Short Name / Acronym" error={errors.short_name}>
                      <input value={form.short_name} onChange={set('short_name')} placeholder="e.g. CSA" maxLength={20} />
                    </Field>
                    <Field label="Institution Type" required error={errors.type}>
                      <select value={form.type} onChange={set('type')}>
                        {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </Field>
                    <Field label="City" required error={errors.city}>
                      <input list="pk-cities" value={form.city} onChange={set('city')} placeholder="e.g. Lahore, Karachi, Islamabad" required />
                      <datalist id="pk-cities">
                        {CITIES.map((c) => <option key={c} value={c} />)}
                      </datalist>
                    </Field>
                    <Field label="Province / Territory" error={errors.province}>
                      <select value={form.province} onChange={set('province')}>
                        {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </Field>
                    <Field label="Campus Address" error={errors.address} className="full">
                      <input value={form.address} onChange={set('address')} placeholder="Street, Sector / Block, Area" />
                    </Field>
                    <Field label="Programs / Levels Offered" error={errors.levels}>
                      <input value={form.levels} onChange={set('levels')} placeholder="e.g. Playgroup – Matric, FSc / ICS" />
                    </Field>
                    <Field label="Monthly Fee Range" error={errors.fee_range}>
                      <input value={form.fee_range} onChange={set('fee_range')} placeholder="e.g. Rs 4,500 – 10,000 / mo" />
                    </Field>
                    <Field label="Affiliation / Board" error={errors.affiliation}>
                      <input value={form.affiliation} onChange={set('affiliation')} placeholder="e.g. BISE Lahore, FBISE, Cambridge" />
                    </Field>
                    <Field label="Principal / Director Name" error={errors.principal_name}>
                      <input value={form.principal_name} onChange={set('principal_name')} placeholder="e.g. Prof. Tariq Mahmood" />
                    </Field>
                    <Field label="Approx. Students" error={errors.student_count}>
                      <input type="number" min="0" value={form.student_count} onChange={set('student_count')} placeholder="250" />
                    </Field>
                    <Field label="Approx. Staff" error={errors.staff_count}>
                      <input type="number" min="0" value={form.staff_count} onChange={set('staff_count')} placeholder="22" />
                    </Field>
                    <Field label="Established Year" error={errors.established}>
                      <input value={form.established} onChange={set('established')} placeholder="2015" />
                    </Field>
                    <Field label="EMIS / Registration #" error={errors.emis_code}>
                      <input value={form.emis_code} onChange={set('emis_code')} placeholder="Optional" />
                    </Field>
                    <Field label="Badge Accent Color" error={errors.logo_color} className="full">
                      <div className="row" style={{ gap: 8 }}>
                        {COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setForm((s) => ({ ...s, logo_color: c }))}
                            aria-label={`Color ${c}`}
                            style={{
                              width: 28, height: 28, borderRadius: 9, background: c, border: form.logo_color === c ? '3px solid var(--text)' : '2px solid transparent', cursor: 'pointer',
                            }}
                          />
                        ))}
                      </div>
                    </Field>
                    <Field label="Tagline / Motto" error={errors.tagline} className="full">
                      <input value={form.tagline} onChange={set('tagline')} placeholder="Short motto shown on the marketplace card" />
                    </Field>
                    <Field label="About Institution" error={errors.description} className="full">
                      <textarea value={form.description} onChange={set('description')} placeholder="Describe facilities, academic focus, labs, hostel, or coaching batches…" />
                    </Field>
                  </div>
                </fieldset>

                <fieldset>
                  <legend>2. Contact &amp; Official Website</legend>
                  <div className="form-grid">
                    <Field label="Official Phone" required error={errors.phone}>
                      <input value={form.phone} onChange={set('phone')} placeholder="042-35123456 or 0300-1234567" required />
                    </Field>
                    <Field label="Official Email" error={errors.email}>
                      <input type="email" value={form.email} onChange={set('email')} placeholder="admissions@school.pk" />
                    </Field>
                    <Field label="Official Website URL" error={errors.website} className="full" help="Visitors on the Marketplace can click directly to visit your official site.">
                      <input value={form.website} onChange={set('website')} placeholder="https://www.yourschool.edu.pk" />
                    </Field>
                  </div>
                </fieldset>

                <fieldset>
                  <legend>3. Campus Administrator Account (Active After Approval)</legend>
                  <div className="form-grid">
                    <Field label="Administrator Full Name" required error={errors.admin_name}>
                      <input value={form.admin_name} onChange={set('admin_name')} placeholder="Full name" required />
                    </Field>
                    <Field label="Desired Admin Username" required error={errors.admin_username} help="Lowercase letters, numbers, dots or underscores">
                      <input value={form.admin_username} onChange={set('admin_username')} placeholder="e.g. crescent_admin" autoCapitalize="off" required />
                    </Field>
                    <Field label="Password" required error={errors.password} help="Minimum 6 characters">
                      <input type="password" value={form.password} onChange={set('password')} minLength={6} required />
                    </Field>
                    <Field label="Confirm Password" required error={errors.confirmPassword}>
                      <input type="password" value={form.confirmPassword} onChange={set('confirmPassword')} minLength={6} required />
                    </Field>
                  </div>
                </fieldset>

                <div className="row between" style={{ marginTop: 18 }}>
                  <Link href="/" className="btn btn-secondary">Cancel</Link>
                  <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                    <Icon name="send" /> {busy ? 'Submitting request…' : 'Submit Registration Request'}
                  </button>
                </div>
              </form>
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}
