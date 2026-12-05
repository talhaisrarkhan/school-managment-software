'use client';

import { useApi } from '../../lib/hooks.js';
import { pkr, date, today } from '../../lib/format.js';
import { Card, Stat, ErrorBox, Loading, Empty, Badge } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { PortalPage } from './usePortal.jsx';

const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);

function Books({ child }) {
  const { data, loading, error, reload } = useApi(`/portal/${child.id}/library`);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  const rows = data?.rows || [];
  const t = today();
  const out = rows.filter((r) => r.status === 'Issued');
  const overdue = out.filter((r) => r.due_date < t);
  const fines = rows.reduce((a, r) => a + (r.fine || 0), 0);

  return (
    <div className="stack">
      <div className="grid grid-3">
        <Stat label={`Books with ${child.name.split(' ')[0]}`} value={out.length} hint={out.length ? `Next due ${date(out.map((r) => r.due_date).sort()[0])}` : 'Nothing borrowed'} tone="primary" icon="book" />
        <Stat label="Overdue" value={overdue.length} hint={overdue.length ? 'Please return to the library' : 'All on time'} tone={overdue.length ? 'danger' : 'success'} icon="alert" />
        <Stat label="Fines charged" value={fines ? pkr(fines) : 'Nil'} hint="Late returns and lost books" tone="neutral" icon="cash" />
      </div>
      <Card title="Borrowing history" flush>
        {rows.length ? (
          <ul className="list">
            {rows.map((r) => {
              const late = r.status === 'Issued' && r.due_date < t;
              return (
                <li key={r.id} style={{ alignItems: 'flex-start' }}>
                  <span className="icon-dot" aria-hidden="true"><Icon name="book" /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="cell-title">{r.title}</div>
                    <div className="cell-sub">{r.author ? `${r.author} · ` : ''}Issued {date(r.issue_date)} · due {date(r.due_date)}{r.return_date ? ` · returned ${date(r.return_date)}` : ''}</div>
                    {late && <div className="small" style={{ color: 'var(--color-danger-700)', marginTop: 2 }}>Overdue by {daysBetween(r.due_date, t)} days — a fine is charged for each late day.</div>}
                    {r.fine > 0 && <div className="small muted" style={{ marginTop: 2 }}>Fine: {pkr(r.fine)}</div>}
                  </div>
                  <Badge tone={late ? 'danger' : undefined}>{late ? 'Overdue' : r.status}</Badge>
                </li>
              );
            })}
          </ul>
        ) : <Empty icon="library" title="No library books borrowed yet">Visit the school library to borrow books.</Empty>}
      </Card>
    </div>
  );
}

export default function PortalLibrary() {
  return (
    <PortalPage title="Library" subtitle={(c) => `${c.name} · ${c.class_section}`}>
      {(child) => <Books key={child.id} child={child} />}
    </PortalPage>
  );
}
