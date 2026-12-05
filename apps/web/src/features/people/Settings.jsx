'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../lib/auth.jsx';
import { put, download } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { pkr, today } from '../../lib/format.js';
import { PageHeader, Card, Field, Tabs, Alert, Loading, ErrorBox, useUi, useAction } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import './people.css';

const F = (key, label, opts = {}) => ({ key, label, ...opts });
const GROUPS = {
  school: {
    label: 'School profile',
    cards: [
      ['Identity', [F('school_name', 'School / college name', { wide: true }), F('school_short', 'Short name', { help: 'Used in SMS and receipts, e.g. CMSC' }), F('urdu_name', 'Name in Urdu', { urdu: true }),
        F('tagline', 'Motto / tagline', { wide: true }), F('principal_name', 'Principal'), F('established', 'Established (year)'),
        F('affiliation', 'Board / university affiliation', { wide: true }), F('emis_code', 'EMIS / registration code')]],
      ['Contact', [F('address', 'Address', { wide: true }), F('city', 'City'), F('phone', 'Phone'), F('email', 'Email', { type: 'email' }), F('website', 'Website')]],
      ['School timings', [F('school_start_time', 'Starts', { type: 'time' }), F('school_end_time', 'Ends', { type: 'time' })]],
    ],
  },
  fees: {
    label: 'Fees & bank',
    cards: [
      ['Bank account (printed on challans)', [F('bank_name', 'Bank'), F('bank_branch', 'Branch'), F('bank_account_title', 'Account title'), F('bank_account_no', 'Account #'),
        F('kuickpay_prefix', '1Bill / Kuickpay prefix', { help: 'Your 5-digit biller prefix. Leave blank if not registered.', inputMode: 'numeric' })]],
      ['Due date & late fine', [F('fee_due_day', 'Due day of month', { type: 'number', min: 1, max: 28 }), F('late_fee', 'Late fine (Rs)', { type: 'number', min: 0 }),
        F('late_fee_cap_percent', 'Fine cap (% of month’s fee)', { type: 'number', min: 0, max: 100, help: 'Fine never exceeds this share of the month’s own dues. 0 = no cap.' }),
        F('currency', 'Currency')]],
    ],
  },
  academics: {
    label: 'Academics & library',
    cards: [
      ['Grading', [F('grading_scheme_school', 'Scheme for school & intermediate', { scheme: true, help: 'IBCC 2026 uses 40% pass marks; legacy BISE used 33%.' }), F('grading_scheme_ug', 'Scheme for BS / undergraduate', { scheme: true })]],
      ['Library fines', [F('library_fine_per_day', 'Late return fine per day (Rs)', { type: 'number', min: 0 }), F('lost_book_fine', 'Lost book fine (Rs)', { type: 'number', min: 0 })]],
    ],
  },
  payroll: { label: 'Payroll', cards: [['EOBI', [F('eobi_employee_share', 'EOBI employee share per month (Rs)', { type: 'number', min: 0, help: 'Deducted from each eligible salary slip.' })]]] },
  system: { label: 'SMS & system', cards: [['SMS', [F('sms_signature', 'SMS signature', { help: 'Added to the end of every SMS, e.g. “CMSC Lahore”.' })]]] },
};

function parseSlabs(json) {
  try { const v = JSON.parse(json || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

function SlabEditor({ value, onChange, disabled }) {
  const slabs = parseSlabs(value);
  const update = (next) => onChange(JSON.stringify(next));
  const setCell = (i, k, v) => update(slabs.map((s, j) => (j === i ? { ...s, [k]: v === '' ? (k === 'upto' ? null : 0) : Number(v) } : s)));
  return (
    <>
      <div className="table-wrap">
        <table className="table compact slab-table">
          <thead><tr><th>Annual income up to (Rs)</th><th>Fixed tax (Rs)</th><th>Rate on the excess (%)</th>{!disabled && <th><span className="sr-only">Remove</span></th>}</tr></thead>
          <tbody>
            {slabs.map((s, i) => (
              <tr key={i}>
                <td><input className="input" aria-label={`Slab ${i + 1} upper limit`} type="number" min="0" value={s.upto ?? ''} placeholder="and above" disabled={disabled} onChange={(e) => setCell(i, 'upto', e.target.value)} /></td>
                <td><input className="input" aria-label={`Slab ${i + 1} fixed tax`} type="number" min="0" value={s.fixed ?? 0} disabled={disabled} onChange={(e) => setCell(i, 'fixed', e.target.value)} /></td>
                <td><input className="input" aria-label={`Slab ${i + 1} rate percent`} type="number" min="0" max="100" step="0.5" value={Math.round((s.rate || 0) * 1000) / 10} disabled={disabled} onChange={(e) => setCell(i, 'rate', e.target.value === '' ? 0 : Number(e.target.value) / 100)} /></td>
                {!disabled && <td className="actions"><button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Remove slab ${i + 1}`} onClick={() => update(slabs.filter((_, j) => j !== i))}><Icon name="trash" /></button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row between" style={{ marginTop: 10 }}>
        <span className="small muted">Tax on the part of income above the previous slab’s limit. Leave the last “up to” blank for “and above”. Update after every Finance Act.</span>
        {!disabled && <button type="button" className="btn btn-secondary btn-sm" onClick={() => update([...slabs, { upto: null, fixed: 0, rate: 0 }])}><Icon name="plus" /> Add slab</button>}
      </div>
      {slabs.length > 0 && (
        <p className="small muted" style={{ marginTop: 8 }}>
          {slabs.map((s, i) => `${i ? `${pkr(slabs[i - 1].upto || 0)} – ` : 'Up to '}${s.upto ? pkr(s.upto) : 'above'}: ${s.fixed ? `${pkr(s.fixed)} + ` : ''}${Math.round((s.rate || 0) * 1000) / 10}%`).join(' · ')}
        </p>
      )}
    </>
  );
}

export default function Settings() {
  const { user, reload: reloadAuth } = useAuth();
  const { toast } = useUi();
  const [runBackup, backingUp] = useAction();
  const isAdmin = user.role === 'admin';
  const { data, loading, error, reload } = useApi('/settings');
  const { data: scales } = useApi('/r/grading_scales', { pageSize: 500 });
  const schemes = useMemo(() => [...new Set((scales?.rows || []).map((r) => r.scheme))], [scales]);
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('school');
  useEffect(() => { if (data) setValues(data); }, [data]);

  if (loading && !values) return <Loading />;
  if (error) return <><PageHeader title="Settings" /><ErrorBox error={error} onRetry={reload} /></>;
  if (!values) return null;

  const dirty = Object.keys(values).some((k) => String(values[k] ?? '') !== String(data[k] ?? ''));
  const set = (k) => (v) => setValues((s) => ({ ...s, [k]: v }));

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErrors({}); setSaveError(null);
    try {
      const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => String(v ?? '') !== String(data[k] ?? '')));
      await put('/settings', changed);
      toast('Settings saved.');
      reload();
      reloadAuth();
    } catch (err) { setErrors(err.details || {}); setSaveError(err); } finally { setBusy(false); }
  }

  function input(fd) {
    const id = `set-${fd.key}`;
    const common = { id, value: values[fd.key] ?? '', disabled: !isAdmin, onChange: (e) => set(fd.key)(e.target.value) };
    let control;
    if (fd.scheme) {
      const opts = schemes.includes(values[fd.key]) || !values[fd.key] ? schemes : [values[fd.key], ...schemes];
      control = <select {...common}>{opts.map((o) => <option key={o}>{o}</option>)}</select>;
    } else {
      control = <input {...common} type={fd.type || 'text'} min={fd.min} max={fd.max} inputMode={fd.inputMode} dir={fd.urdu ? 'rtl' : undefined} className={fd.urdu ? 'urdu' : undefined} style={fd.urdu ? { fontSize: 16 } : undefined} />;
    }
    return <Field key={fd.key} label={fd.label} help={fd.help} error={errors[fd.key]} htmlFor={id} className={fd.wide ? 'full' : ''}>{control}</Field>;
  }

  return (
    <form onSubmit={save}>
      <PageHeader
        title="Settings"
        subtitle="School profile, fee rules, grading, payroll and system options"
        actions={isAdmin && <button type="submit" className="btn btn-success" disabled={busy || !dirty}><Icon name="check" /> {busy ? 'Saving…' : 'Save changes'}</button>}
      />
      {!isAdmin && <div style={{ marginBottom: 14 }}><Alert tone="info">Only the administrator can change settings. You can view them here.</Alert></div>}
      {saveError && <div style={{ marginBottom: 14 }}><ErrorBox error={saveError} /></div>}
      <Tabs tabs={Object.entries(GROUPS).map(([value, g]) => ({ value, label: g.label }))} value={tab} onChange={setTab} />

      <div className="stack">
        {GROUPS[tab].cards.map(([title, fields]) => (
          <Card key={title} title={title}><div className="form-grid">{fields.map(input)}</div></Card>
        ))}
        {tab === 'academics' && (
          <Alert tone="info">Grade bands for each scheme are edited under <Link href="/m/grading_scales">Grading Scales</Link>.</Alert>
        )}
        {tab === 'payroll' && (
          <Card title="Salaried income-tax slabs" sub="Annual amounts used to work out monthly withholding tax on payslips">
            {errors.income_tax_slabs && <div style={{ marginBottom: 10 }}><Alert tone="danger">{errors.income_tax_slabs}</Alert></div>}
            <SlabEditor value={values.income_tax_slabs} onChange={set('income_tax_slabs')} disabled={!isAdmin} />
          </Card>
        )}
        {tab === 'system' && (
          <>
            <Card title="Demo mode">
              <label className="check">
                <input type="checkbox" checked={values.demo_mode === '1'} disabled={!isAdmin} onChange={(e) => set('demo_mode')(e.target.checked ? '1' : '0')} />
                Show the demo role logins on the sign-in page
              </label>
              <p className="small muted" style={{ marginTop: 8 }}>Turn this off — and change the demo passwords — before real staff, parents and students start using the system.</p>
            </Card>
            {isAdmin && (
              <Card title="Backup">
                <div className="row between">
                  <p className="muted" style={{ maxWidth: 520 }}>Download a complete copy of the database (students, fees, results, everything). Keep backups off this computer, e.g. on a USB drive or cloud storage.</p>
                  <button type="button" className="btn btn-primary" disabled={backingUp} onClick={() => runBackup(() => download('/admin/backup', `taleem360-backup-${today()}.db`), 'Backup downloaded.')}>
                    <Icon name="download" /> {backingUp ? 'Preparing…' : 'Download backup'}
                  </button>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
      {isAdmin && dirty && (
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" className="btn btn-secondary" onClick={() => { setValues(data); setErrors({}); }}>Discard</button>
          <button type="submit" className="btn btn-success" disabled={busy}><Icon name="check" /> {busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      )}
    </form>
  );
}
