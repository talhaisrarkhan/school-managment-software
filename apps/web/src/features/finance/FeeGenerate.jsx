'use client';

import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { useApi, useQueryParam } from '../../lib/hooks.js';
import { post } from '../../lib/api.js';
import { pkr, monthLabel, thisMonth, date } from '../../lib/format.js';
import { PageHeader, Card, Field, Alert, ErrorBox, Spinner, useUi } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import Icon from '../../components/Icon.jsx';
import { MonthSelect } from './shared.jsx';

export default function FeeGenerate() {
  const { confirm } = useUi();
  const [month, setMonth] = useQueryParam('month', thisMonth());
  const [scope, setScope] = useState('all');
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const ids = { cls: useId(), sec: useId(), due: useId() };

  const scopeQuery = scope === 'section' ? { section_id: sectionId } : scope === 'class' ? { class_id: classId } : {};
  const scopeReady = scope === 'all' || (scope === 'class' && classId) || (scope === 'section' && sectionId);
  const { data: preview, loading: previewLoading, error: previewError, reload } = useApi(scopeReady && month ? '/fees/generate/preview' : null, { month, ...scopeQuery });
  useEffect(() => { if (preview?.due_date) setDueDate(preview.due_date); }, [preview?.due_date]);
  useEffect(() => { setResult(null); setError(null); }, [month, scope, classId, sectionId]);

  async function generate() {
    const ok = await confirm({
      title: `Generate ${monthLabel(month)} challans?`,
      message: `${preview.eligible} challan${preview.eligible === 1 ? '' : 's'} will be created with due date ${date(dueDate)}. Unpaid earlier dues are carried forward as arrears.`,
      confirmLabel: 'Generate',
    });
    if (!ok) return;
    setBusy(true); setError(null);
    try {
      setResult(await post('/fees/generate', { month, due_date: dueDate, ...scopeQuery }));
      reload();
    } catch (e) { setError(e); } finally { setBusy(false); }
  }

  const listLink = `/fees/challans?month=${month}`;
  return (
    <>
      <PageHeader title="Generate fee challans" subtitle="Create monthly challans for a whole campus, one class or one section" crumbs={[{ label: 'Fees', to: '/fees/challans' }, { label: 'Generate' }]} />
      <div className="grid grid-main">
        <Card title="Challan run">
          <div className="form-grid">
            <MonthSelect label="Fee month" value={month} onChange={setMonth} back={6} fwd={2} />
            <Field label="Due date" htmlFor={ids.due} required help="Late fine applies after this date">
              <input id={ids.due} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
            </Field>
          </div>
          <fieldset>
            <legend>Who to bill</legend>
            <div className="chip-group" role="radiogroup" aria-label="Scope" style={{ marginBottom: 14 }}>
              {[['all', 'All classes'], ['class', 'One class'], ['section', 'One section']].map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={scope === v} className={`chip${scope === v ? ' active' : ''}`} onClick={() => setScope(v)}>{l}</button>
              ))}
            </div>
            {scope === 'class' && (
              <Field label="Class" htmlFor={ids.cls} required>
                <RefSelect id={ids.cls} resource="classes" value={classId} onChange={setClassId} placeholder="Choose a class" />
              </Field>
            )}
            {scope === 'section' && (
              <Field label="Section" htmlFor={ids.sec} required>
                <RefSelect id={ids.sec} resource="sections" value={sectionId} onChange={setSectionId} placeholder="Choose a section" />
              </Field>
            )}
          </fieldset>

          {previewError && <ErrorBox error={previewError} onRetry={reload} />}
          {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}

          {!scopeReady ? <Alert tone="info">Choose the {scope} to bill.</Alert> : previewLoading && !preview ? <Spinner /> : preview && (
            <div className="fin-summary" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              <div><div className="k">Active students</div><div className="v">{preview.students}</div></div>
              <div><div className="k">Already billed</div><div className="v">{preview.already}</div></div>
              <div><div className="k">Admitted later</div><div className="v">{preview.not_admitted}</div></div>
              <div style={{ background: 'var(--color-accent-50)', borderColor: 'var(--color-accent-200)' }}><div className="k">Will be created</div><div className="v" style={{ color: 'var(--color-accent-700)' }}>{preview.eligible}</div></div>
            </div>
          )}

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Link href={listLink} className="btn btn-secondary">View {monthLabel(month, false)} challans</Link>
            <button type="button" className="btn btn-success" disabled={busy || !scopeReady || !preview?.eligible || !dueDate} onClick={generate}>
              <Icon name="receipt" /> {busy ? 'Generating…' : preview?.eligible ? `Generate ${preview.eligible} challans` : 'Nothing to generate'}
            </button>
          </div>

          {result && (
            <div style={{ marginTop: 16 }}>
              <Alert tone="success">
                <b>{result.created} challan{result.created === 1 ? '' : 's'} created</b> for {monthLabel(month)} totalling {pkr(result.total)}
                {result.skipped ? ` · ${result.skipped} skipped (already billed, admitted later, or nothing due)` : ''}.
                <div style={{ marginTop: 8 }}><Link href={listLink} className="btn btn-sm btn-primary">Open challans to print or collect</Link></div>
              </Alert>
            </div>
          )}
        </Card>

        <Card title="How challans are built">
          <ul className="small" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, color: 'var(--text-soft)' }}>
            <li><b>Monthly heads</b> (tuition, computer lab…) are charged every month from the class fee structure.</li>
            <li><b>Annual heads</b> (exam, annual charges) are charged only in their due month; <b>admission fee</b> only in the admission month.</li>
            <li><b>Transport</b> and <b>hostel</b> charges are added for students on a route or in a room.</li>
            <li><b>Concessions</b> (sibling, Hafiz-e-Quran, staff child, orphan…) reduce the heads they apply to.</li>
            <li><b>Arrears</b>: unpaid earlier challans are carried into this one so parents pay a single challan.</li>
            <li>Students already billed for the month are skipped, so running it twice is safe.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
