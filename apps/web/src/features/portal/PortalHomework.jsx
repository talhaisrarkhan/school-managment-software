'use client';

import { useMemo, useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { date, today } from '../../lib/format.js';
import { Card, ErrorBox, Loading, Empty, Badge } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { PortalPage } from './usePortal.jsx';

function addDays(ds, n) {
  const d = new Date(`${ds}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dueBadge(due) {
  if (!due) return null;
  const t = today();
  if (due < t) return <Badge tone="neutral">Was due {date(due)}</Badge>;
  if (due === t) return <Badge tone="warning">Due today</Badge>;
  if (due === addDays(t, 1)) return <Badge tone="warning">Due tomorrow</Badge>;
  return <Badge tone="info">Due {date(due)}</Badge>;
}

function dayHeading(ds) {
  const t = today();
  if (ds === t) return 'Today';
  if (ds === addDays(t, -1)) return 'Yesterday';
  return date(ds, { withDay: true });
}

function Diary({ child }) {
  const { data, loading, error, reload } = useApi(`/portal/${child.id}/homework`);
  const [subject, setSubject] = useState('');
  const subjects = useMemo(() => [...new Set((data?.rows || []).map((r) => r.subject || 'General'))].sort(), [data]);
  const groups = useMemo(() => {
    const out = [];
    for (const r of (data?.rows || []).filter((x) => !subject || (x.subject || 'General') === subject)) {
      const last = out[out.length - 1];
      if (last && last.date === r.date) last.items.push(r); else out.push({ date: r.date, items: [r] });
    }
    return out;
  }, [data, subject]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  const pending = (data?.rows || []).filter((r) => r.due_date && r.due_date >= today()).length;

  return (
    <div className="stack">
      {subjects.length > 1 && (
        <div className="chip-group" role="group" aria-label="Filter by subject">
          <button type="button" className={`chip${!subject ? ' active' : ''}`} aria-pressed={!subject} onClick={() => setSubject('')}>All subjects</button>
          {subjects.map((s) => <button key={s} type="button" className={`chip${subject === s ? ' active' : ''}`} aria-pressed={subject === s} onClick={() => setSubject(s)}>{s}</button>)}
        </div>
      )}
      {pending > 0 && <div className="green-panel" style={{ padding: '14px 18px' }}><b>{pending}</b> task{pending === 1 ? '' : 's'} still due — check the dates below.</div>}
      {groups.length ? (
        <div>
          {groups.map((g) => (
            <section key={g.date} aria-label={dayHeading(g.date)}>
              <h3 className="hw-day">{dayHeading(g.date)}</h3>
              <div className="card">
                {g.items.map((h) => (
                  <article key={h.id} className="hw-item">
                    <span className="dot" aria-hidden="true"><Icon name="homework" /></span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="row" style={{ gap: 8 }}>
                        <span className="badge badge-primary">{h.subject || 'General'}</span>
                        {dueBadge(h.due_date)}
                      </div>
                      <div className="cell-title" style={{ marginTop: 6 }}>{h.title}</div>
                      {h.details && <p className="small" style={{ color: 'var(--text-soft)', marginTop: 2, whiteSpace: 'pre-line' }}>{h.details}</p>}
                      {h.teacher && <div className="cell-sub" style={{ marginTop: 4 }}>{h.teacher}</div>}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : <Card><Empty icon="homework" title="No homework in the last 6 weeks" /></Card>}
    </div>
  );
}

export default function PortalHomework() {
  return (
    <PortalPage title="Homework diary" subtitle={(c) => `${c.name} · ${c.class_section} · last 6 weeks`}>
      {(child) => <Diary key={child.id} child={child} />}
    </PortalPage>
  );
}

