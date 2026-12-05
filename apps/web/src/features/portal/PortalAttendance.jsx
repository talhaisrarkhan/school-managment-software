'use client';

import { useMemo, useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { thisMonth, addMonths, monthLabel, date, today, ATT_LABEL } from '../../lib/format.js';
import { Card, Stat, ErrorBox, Loading, Empty, Badge } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { PortalPage } from './usePortal.jsx';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LEGEND = [['P', 'Present', 'var(--color-accent-600)'], ['A', 'Absent', '#c2410c'], ['L', 'Leave', 'var(--color-primary-500)'], ['Lt', 'Late', 'var(--color-gold-500)'], ['H', 'Holiday', 'var(--color-primary-100)']];
const pad = (n) => String(n).padStart(2, '0');

function MonthView({ child }) {
  const [month, setMonth] = useState(thisMonth());
  const { data, loading, error, reload } = useApi(`/portal/${child.id}/attendance`, { month });
  const current = thisMonth();
  const todayStr = today();

  const cells = useMemo(() => {
    if (!data) return [];
    const [y, m] = month.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const days = new Date(y, m, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Monday-first grid
    const byDate = Object.fromEntries(data.rows.map((r) => [r.date, r]));
    const holiday = (d) => data.holidays.find((h) => d >= h.start_date && d <= h.end_date);
    const out = Array.from({ length: lead }, (_, i) => ({ key: `b${i}`, blank: true }));
    for (let d = 1; d <= days; d++) {
      const ds = `${month}-${pad(d)}`;
      const dow = new Date(y, m - 1, d).getDay();
      const rec = byDate[ds];
      const hol = holiday(ds);
      let status = rec?.status || null;
      let label = rec ? ATT_LABEL[rec.status] : dow === 0 ? 'Sunday' : hol ? `Holiday – ${hol.title}` : ds > todayStr ? 'Upcoming' : 'Not marked';
      if (!rec && hol) status = 'H';
      out.push({ key: ds, d, ds, status, label, remarks: rec?.remarks, sunday: dow === 0, today: ds === todayStr });
    }
    return out;
  }, [data, month, todayStr]);

  const sum = data?.summary || { P: 0, A: 0, L: 0, Lt: 0 };
  const marked = sum.P + sum.A + sum.L + sum.Lt;
  const pctPresent = marked ? Math.round(((sum.P + sum.Lt) / marked) * 100) : null;
  const notes = data?.rows.filter((r) => r.status !== 'P') || [];

  return (
    <div className="stack">
      <div className="grid grid-4 keep-2">
        <Stat label="Attendance" value={pctPresent === null ? '—' : `${pctPresent}%`} hint={marked ? `${sum.P + sum.Lt} of ${marked} school days` : 'Nothing marked this month'} tone="success" icon="attendance" />
        <Stat label="Absent" value={sum.A} hint="days" tone={sum.A ? 'danger' : 'neutral'} icon="alert" />
        <Stat label="Leave" value={sum.L} hint="approved days" tone="neutral" icon="calendarcheck" />
        <Stat label="Late arrivals" value={sum.Lt} hint="counted as present" tone={sum.Lt ? 'warning' : 'neutral'} icon="timetable" />
      </div>

      <Card
        title="Monthly calendar"
        actions={(
          <div className="month-nav">
            <button type="button" className="btn btn-secondary btn-sm btn-icon" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month"><Icon name="chevronleft" /></button>
            <strong aria-live="polite">{monthLabel(month)}</strong>
            <button type="button" className="btn btn-secondary btn-sm btn-icon" onClick={() => setMonth(addMonths(month, 1))} disabled={month >= current} aria-label="Next month"><Icon name="chevronright" /></button>
          </div>
        )}
      >
        {error ? <ErrorBox error={error} onRetry={reload} /> : loading && !data ? <Loading /> : (
          <>
            <div className="cal" role="group" aria-label={`Attendance for ${monthLabel(month)}`} style={{ opacity: loading ? 0.6 : 1 }}>
              {DOW.map((d) => <div key={d} className="dow" aria-hidden="true">{d}</div>)}
              {cells.map((c) => (c.blank ? <div key={c.key} aria-hidden="true" /> : (
                <div key={c.key} title={`${date(c.ds)} – ${c.label}${c.remarks ? ` (${c.remarks})` : ''}`}>
                  <span className={`day${c.status ? ` on-${c.status}` : ''}${c.sunday || (!c.status && c.label === 'Upcoming') ? ' muted' : ''}${c.today ? ' today' : ''}`}>
                    <span aria-hidden="true">{c.d}</span>
                    <span className="sr-only">{date(c.ds, { withDay: true })}: {c.label}</span>
                  </span>
                </div>
              )))}
            </div>
            <div className="cal-legend">
              {LEGEND.map(([k, l, c]) => <span key={k}><i style={{ background: c, boxShadow: k === 'H' ? 'inset 0 0 0 1px var(--color-primary-300)' : undefined }} />{l}</span>)}
              <span><i style={{ background: 'transparent', boxShadow: '0 0 0 2px var(--color-primary-800)' }} />Today</span>
            </div>
          </>
        )}
      </Card>

      <Card title="Absences, leave & late arrivals" flush>
        {notes.length ? (
          <ul className="list">
            {notes.map((r) => (
              <li key={r.date}>
                <div style={{ flex: 1 }}><div className="cell-title">{date(r.date, { withDay: true })}</div>{r.remarks && <div className="cell-sub">{r.remarks}</div>}</div>
                <Badge tone={r.status === 'A' ? 'danger' : r.status === 'Lt' ? 'warning' : 'info'}>{ATT_LABEL[r.status]}</Badge>
              </li>
            ))}
          </ul>
        ) : <Empty icon="checkcircle" title={marked ? 'Present every day this month' : 'No attendance recorded'} />}
      </Card>
    </div>
  );
}

export default function PortalAttendance() {
  return (
    <PortalPage title="Attendance" subtitle={(c) => `${c.name} · ${c.class_section}`}>
      {(child) => <MonthView key={child.id} child={child} />}
    </PortalPage>
  );
}
