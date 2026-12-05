'use client';

import Link from 'next/link';
import { useApi } from '../../lib/hooks.js';
import { time } from '../../lib/format.js';
import { PageHeader, Card, Empty, ErrorBox, Loading, Badge } from '../../components/ui.jsx';
import { Letterhead, PrintButton } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';
import TimetableGrid, { DAY_NAMES, todayKey } from './TimetableGrid.jsx';

function nowHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function MyTimetable() {
  const { data, loading, error, reload } = useApi('/me/timetable');
  const rows = data?.rows || [];
  const slots = rows.map((r) => ({ ...r, title: r.subject, sub: r.section }));
  const today = todayKey();
  const todays = slots.filter((s) => s.day === today).sort((a, b) => a.period - b.period);
  const now = nowHHMM();
  const sections = new Set(rows.map((r) => r.section)).size;

  return (
    <>
      <div className="no-print"><PageHeader title="My timetable" subtitle="Your teaching periods for the week" actions={slots.length > 0 && <PrintButton />} /></div>
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : (
        <div className="stack">
          <div className="hero-card no-print">
            <div className="row between" style={{ position: 'relative', zIndex: 1, alignItems: 'flex-end' }}>
              <div>
                <span className="badge">{DAY_NAMES[today] || 'Sunday'}</span>
                <h2 style={{ fontSize: 22, fontWeight: 800, marginTop: 10 }}>
                  {todays.length ? `${todays.length} period${todays.length === 1 ? '' : 's'} today` : 'No classes today'}
                </h2>
                <p style={{ marginTop: 4 }}>{rows.length} periods a week across {sections} class{sections === 1 ? '' : 'es'}</p>
              </div>
              <Link href="/attendance" className="btn btn-success"><Icon name="attendance" /> Mark attendance</Link>
            </div>
          </div>

          {todays.length > 0 && (
            <Card title="Today" flush className="no-print">
              <ul className="list">
                {todays.map((p) => {
                  const current = p.start_time && p.end_time && p.start_time <= now && now < p.end_time;
                  const done = p.end_time && p.end_time <= now;
                  return (
                    <li key={p.period} style={current ? { background: 'var(--color-accent-50)' } : undefined}>
                      <span className="badge badge-primary">P{p.period}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="cell-title">{p.subject || 'Free period'}</div>
                        <div className="cell-sub">{p.section}{p.room ? ` · Room ${p.room}` : ''}</div>
                      </div>
                      <span className="small muted nowrap">{time(p.start_time)} – {time(p.end_time)}</span>
                      {current ? <Badge tone="success" dot>Now</Badge> : done ? <Badge tone="neutral">Done</Badge> : null}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          <div className="print-only"><Letterhead subtitle="Teacher timetable" /></div>
          <Card title="Week at a glance" sub="Subject · class" flush>
            {slots.length ? <TimetableGrid slots={slots} caption="My weekly timetable" /> : <Empty icon="timetable" title="No periods assigned to you yet">Ask the principal to add you to the timetable.</Empty>}
          </Card>
        </div>
      )}
    </>
  );
}
