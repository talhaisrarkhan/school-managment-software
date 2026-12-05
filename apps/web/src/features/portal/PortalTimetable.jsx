'use client';

import { useMemo, useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { time } from '../../lib/format.js';
import { Card, ErrorBox, Loading, Empty, Badge } from '../../components/ui.jsx';
import { PrintButton } from '../../components/Print.jsx';
import { PortalPage, DAYS, DAY_NAME, todayDay } from './usePortal.jsx';

const mins = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + m; };

function Week({ child }) {
  const { data, loading, error, reload } = useApi(`/portal/${child.id}/timetable`);
  const [day, setDay] = useState(todayDay());
  const isToday = (d) => d === todayDay() && new Date().getDay() !== 0;

  const { byDay, periods } = useMemo(() => {
    const out = {};
    const p = new Map();
    for (const r of data?.rows || []) {
      (out[r.day] ||= []).push(r);
      if (!p.has(r.period)) p.set(r.period, r);
    }
    for (const d of Object.keys(out)) out[d].sort((a, b) => a.period - b.period);
    return { byDay: out, periods: [...p.values()].sort((a, b) => a.period - b.period) };
  }, [data]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  if (!data?.rows.length) return <Card><Empty icon="timetable" title="The timetable has not been published yet" /></Card>;

  const now = new Date().getHours() * 60 + new Date().getMinutes();
  const list = byDay[day] || [];
  return (
    <div className="stack">
      <Card
        title={DAY_NAME[day]}
        sub={isToday(day) ? 'Today' : undefined}
        flush
        actions={<span className="small muted">{list.filter((p) => p.subject).length} classes</span>}
      >
        <div className="chip-group no-print" role="group" aria-label="Day" style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
          {DAYS.map((d) => (
            <button key={d} type="button" className={`chip${day === d ? ' active' : ''}`} aria-pressed={day === d} onClick={() => setDay(d)}>
              {d}{isToday(d) ? ' •' : ''}
            </button>
          ))}
        </div>
        {list.length ? list.map((p) => {
          const live = isToday(day) && now >= mins(p.start_time) && now < mins(p.end_time);
          return (
            <div key={p.period} className={`period${p.subject ? '' : ' free'}${live ? ' now' : ''}`}>
              <span className="slot" aria-label={`Period ${p.period}`}>{p.period}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="cell-title">{p.subject || p.room || 'Free period'} {live && <Badge tone="success">Now</Badge>}</div>
                <div className="cell-sub">{p.teacher || (p.subject ? '' : 'Break / activity')}{p.subject && p.room ? ` · ${p.room}` : ''}</div>
              </div>
              <span className="small muted nowrap">{time(p.start_time)} – {time(p.end_time)}</span>
            </div>
          );
        }) : <Empty icon="timetable" title="No classes on this day" />}
      </Card>

      <Card title="Full week" sub={data.section} className="week-table" flush actions={<PrintButton label="Print" className="btn btn-ghost btn-sm" />}>
        <div className="table-wrap">
          <table className="table compact">
            <thead>
              <tr><th scope="col">Period</th>{DAYS.map((d) => <th key={d} scope="col" style={isToday(d) ? { color: 'var(--color-primary-800)' } : undefined}>{d}</th>)}</tr>
            </thead>
            <tbody>
              {periods.map((p) => (
                <tr key={p.period}>
                  <th scope="row" style={{ position: 'static', textTransform: 'none', letterSpacing: 0, fontSize: 12.5 }}>
                    P{p.period}<div className="cell-sub" style={{ fontWeight: 500 }}>{time(p.start_time)}</div>
                  </th>
                  {DAYS.map((d) => {
                    const c = (byDay[d] || []).find((x) => x.period === p.period);
                    return (
                      <td key={d} style={isToday(d) ? { background: 'var(--color-accent-50)' } : undefined}>
                        {c ? (c.subject ? <><div className="cell-title" style={{ fontSize: 13 }}>{c.subject}</div><div className="cell-sub">{c.teacher}</div></> : <span className="muted small">{c.room || 'Free'}</span>) : <span className="muted">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default function PortalTimetable() {
  return (
    <PortalPage title="Timetable" subtitle={(c) => `${c.name} · ${c.class_section}`}>
      {(child) => <Week key={child.id} child={child} />}
    </PortalPage>
  );
}
