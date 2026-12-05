'use client';

import Link from 'next/link';
import { useApi } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { pkr, date, time, pct, today } from '../../lib/format.js';
import { Card, Stat, Empty, ErrorBox, Loading, Avatar, Badge } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { PortalPage, DAY_NAME } from './usePortal.jsx';

const TILES = [
  ['Attendance', '/portal/attendance', 'attendance'],
  ['Timetable', '/portal/timetable', 'timetable'],
  ['Homework', '/portal/homework', 'homework'],
  ['Results', '/portal/results', 'award'],
  ['Date sheet', '/portal/exams', 'calendar'],
  ['Fee challans', '/portal/fees', 'wallet'],
  ['Library', '/portal/library', 'book'],
  ['Apply for leave', '/leaves', 'calendarcheck'],
  ['Complaints', '/complaints', 'inbox'],
];

function nowMinutes() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
const mins = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + m; };

function Home({ child }) {
  const { data, loading, error, reload } = useApi(`/portal/${child.id}/overview`);
  const notices = useApi('/notices/feed');
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  if (!data) return null;
  const s = data.student;
  const monthPct = data.month.total ? pct(data.month.present, data.month.total) : null;
  const sessionPct = data.session.total ? pct(data.session.present, data.session.total) : null;
  const ex = data.latestExam;
  const exPct = ex?.total ? Math.round((ex.obtained / ex.total) * 1000) / 10 : null;
  const dues = data.dues?.n || 0;
  const overdue = dues > 0 && data.dues.due && data.dues.due < today();
  const isSunday = new Date().getDay() === 0;
  const now = nowMinutes();

  return (
    <div className="stack">
      <section className="hero-card" aria-label="Student summary">
        <div className="portal-hero">
          <Avatar name={s.name} size="lg" />
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2>{s.name}</h2>
            <div className="meta">
              <span>{s.class_section}</span>
              {s.roll_no && <span>Roll # {s.roll_no}</span>}
              <span>{s.admission_no}</span>
            </div>
          </div>
          {sessionPct !== null && (
            <div className="center" style={{ flexShrink: 0 }}>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#fff', lineHeight: 1 }}>{sessionPct}%</div>
              <div className="small" style={{ color: 'var(--color-primary-200)' }}>attendance<br />this session</div>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-4 keep-2">
        <Stat label="Attendance this month" value={monthPct === null ? '—' : `${monthPct}%`} hint={data.month.total ? `${data.month.present} of ${data.month.total} days · ${data.month.absent || 0} absent` : 'Not marked yet'} tone="success" icon="attendance" to="/portal/attendance" />
        <Stat label="Fee due" value={dues > 0 ? pkr(dues) : 'Nil'} hint={dues > 0 ? `${overdue ? 'Overdue since' : 'Due by'} ${date(data.dues.due)}` : 'All challans paid'} tone={dues > 0 ? (overdue ? 'danger' : 'warning') : 'success'} icon="wallet" to="/portal/fees" />
        <Stat label="Latest result" value={exPct === null ? '—' : `${exPct}%`} hint={ex ? `${ex.name} · ${ex.obtained}/${ex.total}` : 'No result published yet'} tone="neutral" icon="award" to="/portal/results" />
        <Stat label="Homework this week" value={data.homework.length} hint={data.homework[0] ? `Latest: ${data.homework[0].subject || 'General'}` : 'Nothing assigned'} tone="neutral" icon="homework" to="/portal/homework" />
      </div>

      <nav className="tiles" aria-label="Portal sections">
        {TILES.map(([label, to, icon], i) => (
          <Link key={to} href={to} className={`tile${i % 4 === 1 ? ' blue' : ''}`}><Icon name={icon} />{label}</Link>
        ))}
      </nav>

      <div className="grid grid-3">
        <Card title="Today’s classes" sub={isSunday ? 'Sunday — no classes' : DAY_NAME[data.day] || data.day} flush actions={<Link href="/portal/timetable" className="btn btn-ghost btn-sm">Week</Link>}>
          {data.todayPeriods.length ? (
            <div>
              {data.todayPeriods.map((p) => {
                const live = !isSunday && now >= mins(p.start_time) && now < mins(p.end_time);
                return (
                  <div key={p.period} className={`period${p.subject ? '' : ' free'}${live ? ' now' : ''}`}>
                    <span className="slot" aria-label={`Period ${p.period}`}>{p.period}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="cell-title">{p.subject || p.room || 'Free period'} {live && <Badge tone="success">Now</Badge>}</div>
                      <div className="cell-sub">{p.teacher || (p.subject ? '' : 'Break / activity')}{p.subject && p.room ? ` · ${p.room}` : ''}</div>
                    </div>
                    <span className="small muted nowrap">{time(p.start_time)}</span>
                  </div>
                );
              })}
            </div>
          ) : <Empty icon="timetable" title={isSunday ? 'Enjoy your Sunday' : 'No classes today'} />}
        </Card>

        <Card title="Recent homework" flush actions={<Link href="/portal/homework" className="btn btn-ghost btn-sm">All</Link>}>
          {data.homework.length ? (
            <div>
              {data.homework.map((h) => (
                <div key={h.id} className="hw-item">
                  <span className="dot"><Icon name="homework" /></span>
                  <div style={{ minWidth: 0 }}>
                    <div className="cell-title">{h.title}</div>
                    <div className="cell-sub">{h.subject || 'General'} · given {date(h.date)}{h.due_date ? ` · due ${date(h.due_date)}` : ''}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : <Empty icon="homework" title="No homework in the last week" />}
        </Card>

        <Card title="Notices" flush actions={<Link href="/notices" className="btn btn-ghost btn-sm">All</Link>}>
          {notices.data?.rows?.length ? (
            <ul className="list">
              {notices.data.rows.slice(0, 4).map((n) => (
                <li key={n.id} style={{ alignItems: 'flex-start' }}>
                  <Icon name={n.is_pinned ? 'pin' : 'megaphone'} size={18} style={{ color: n.is_pinned ? 'var(--color-gold-600)' : 'var(--text-muted)', marginTop: 2, flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <div className="cell-title">{n.title}</div>
                    <div className="cell-sub">{date(n.publish_date)}</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : notices.loading ? <Loading /> : <Empty title="No notices" />}
        </Card>
      </div>
    </div>
  );
}

export default function PortalHome() {
  const { user } = useAuth();
  return (
    <PortalPage title={user.role === 'parent' ? 'My children' : 'My portal'} subtitle={user.role === 'parent' ? 'Attendance, homework, results and fees at a glance' : 'Your classes, homework, results and fees'}>
      {(child) => <Home key={child.id} child={child} />}
    </PortalPage>
  );
}
