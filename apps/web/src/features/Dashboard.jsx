'use client';

import Link from 'next/link';
import Redirect from '../components/Redirect.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useApi } from '../lib/hooks.js';
import { pkr, date, time, monthLabel, ROLE_LABEL } from '../lib/format.js';
import { PageHeader, Card, Stat, Loading, ErrorBox, Empty, Badge } from '../components/ui.jsx';
import { BarChart, LineChart, HBarList } from '../components/Charts.jsx';
import Icon from '../components/Icon.jsx';

const STAT_LINKS = {
  'Active students': '/students', Staff: '/m/staff', "Today's attendance": '/attendance/report', 'Outstanding dues': '/fees/defaulters',
  'Total outstanding': '/fees/defaulters', 'New enquiries': '/m/enquiries', 'Open enquiries': '/m/enquiries', 'Pending approvals': '/leaves/review',
  'Salaries unpaid': '/payroll', 'Issued now': '/library', Overdue: '/library', "Today's visitors": '/m/visitors', 'Open complaints': '/m/complaints',
  'Follow-ups due': '/m/enquiries', Vehicles: '/m/vehicles', Routes: '/m/routes', Hostels: '/m/hostels', Residents: '/students',
  'My classes': '/attendance', 'Attendance to mark': '/attendance', 'Periods today': '/me/timetable', 'Homework posted (7 days)': '/m/homework',
  Titles: '/m/books',
};

const Q = (label, to, icon) => ({ label, to, icon });
const QUICK = {
  admin: [Q('New admission', '/admission', 'plus'), Q('Collect fee', '/fees/challans', 'wallet'), Q('Attendance', '/attendance', 'attendance'), Q('Results', '/exams/results', 'award'), Q('Send SMS', '/sms', 'sms'), Q('Reports', '/reports', 'chart'), Q('Users & logins', '/users', 'key')],
  principal: [Q('New admission', '/admission', 'plus'), Q('Approve leaves', '/leaves/review', 'calendarcheck'), Q('Attendance', '/attendance/report', 'attendance'), Q('Results', '/exams/results', 'award'), Q('Defaulters', '/fees/defaulters', 'alert'), Q('Reports', '/reports', 'chart')],
  teacher: [Q('Mark attendance', '/attendance', 'attendance'), Q('Enter marks', '/exams/marks', 'pencil'), Q('Homework diary', '/m/homework', 'homework'), Q('My timetable', '/me/timetable', 'timetable'), Q('Results', '/exams/results', 'award'), Q('Apply for leave', '/leaves', 'calendarcheck')],
  accountant: [Q('Collect fee', '/fees/challans', 'wallet'), Q('Generate challans', '/fees/generate', 'receipt'), Q('Defaulters', '/fees/defaulters', 'alert'), Q('Payroll', '/payroll', 'card'), Q('Expenses', '/m/expenses', 'trendingdown'), Q('Reports', '/reports', 'chart')],
  librarian: [Q('Issue a book', '/library', 'book'), Q('Catalogue', '/m/books', 'library'), Q('Notices', '/notices', 'megaphone'), Q('Apply for leave', '/leaves', 'calendarcheck')],
  receptionist: [Q('New admission', '/admission', 'plus'), Q('Enquiries', '/m/enquiries', 'enquiry'), Q('Visitor book', '/m/visitors', 'visitor'), Q('Complaints', '/m/complaints', 'inbox'), Q('Send SMS', '/sms', 'sms'), Q('Certificates', '/certificates', 'award')],
  transport: [Q('Students on routes', '/students', 'students'), Q('Routes', '/m/routes', 'route'), Q('Vehicles', '/m/vehicles', 'bus'), Q('Apply for leave', '/leaves', 'calendarcheck')],
  warden: [Q('Residents', '/students', 'students'), Q('Rooms', '/m/hostel_rooms', 'bed'), Q('Hostels', '/m/hostels', 'hostel'), Q('Apply for leave', '/leaves', 'calendarcheck')],
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function Notices({ notices }) {
  return (
    <Card title="Notice board" flush actions={<Link href="/notices" className="btn btn-ghost btn-sm">View all</Link>}>
      {notices.length ? (
        <ul className="list">
          {notices.map((n) => (
            <li key={n.id} style={{ alignItems: 'flex-start' }}>
              <Icon name={n.is_pinned ? 'pin' : 'megaphone'} size={18} style={{ color: n.is_pinned ? 'var(--color-gold-600)' : 'var(--text-muted)', marginTop: 2 }} />
              <div style={{ minWidth: 0 }}>
                <div className="cell-title">{n.title}</div>
                <div className="cell-sub">{date(n.publish_date)} · {n.audience}</div>
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty title="No notices" />}
    </Card>
  );
}

function Events({ events }) {
  return (
    <Card title="Upcoming events & holidays" flush>
      {events.length ? (
        <ul className="list">
          {events.map((e) => (
            <li key={e.id}>
              <div className="center" style={{ width: 44, flexShrink: 0, background: 'var(--color-primary-50)', borderRadius: 10, padding: '4px 0' }}>
                <div style={{ fontSize: 16, fontWeight: 750, color: 'var(--color-primary-700)', lineHeight: 1.1 }}>{e.start_date.slice(8)}</div>
                <div className="small muted" style={{ fontSize: 10.5 }}>{new Date(`${e.start_date}T00:00:00`).toLocaleString('en-US', { month: 'short' })}</div>
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="cell-title">{e.title}</div>
                <div className="cell-sub">{date(e.start_date)}{e.end_date && e.end_date !== e.start_date ? ` – ${date(e.end_date)}` : ''}</div>
              </div>
              <Badge tone={e.type === 'Holiday' ? 'info' : e.type === 'Exam' ? 'warning' : 'neutral'}>{e.type}</Badge>
            </li>
          ))}
        </ul>
      ) : <Empty title="Nothing scheduled" />}
    </Card>
  );
}

export default function Dashboard() {
  const { user, profile } = useAuth();
  const { data, loading, error, reload } = useApi(['student', 'parent', 'superadmin'].includes(user.role) ? null : '/dashboard');
  if (user.role === 'superadmin') return <Redirect to="/superadmin" />;
  if (['student', 'parent'].includes(user.role)) return <Redirect to="/portal" />;

  const name = profile.staff?.name || user.full_name;
  const s = data?.series || {};
  const l = data?.lists || {};
  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="hero-card" style={{ marginBottom: 16 }}>
        <div className="row between" style={{ alignItems: 'flex-end', position: 'relative', zIndex: 1 }}>
          <div>
            <span className="badge">{ROLE_LABEL[user.role]}</span>
            <h2 style={{ fontSize: 24, fontWeight: 800, marginTop: 10, letterSpacing: '-0.02em' }}>{greeting()}, {name.split(' ').slice(0, 2).join(' ')}</h2>
            <p style={{ marginTop: 4 }}>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
          {QUICK[user.role]?.[0] && (
            <Link href={QUICK[user.role][0].to} className="btn btn-success btn-lg"><Icon name={QUICK[user.role][0].icon} /> {QUICK[user.role][0].label}</Link>
          )}
        </div>
      </div>
      {QUICK[user.role] && (
        <div className="tiles" style={{ marginBottom: 16 }}>
          {QUICK[user.role].slice(1).map((q, i) => (
            <Link key={q.to} href={q.to} className={`tile${i % 3 === 1 ? ' blue' : ''}`}><Icon name={q.icon} />{q.label}</Link>
          ))}
        </div>
      )}
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && (
        <div className="stack">
          <div className="grid grid-4 keep-2">
            {data.cards.map((c) => <Stat key={c.label} {...c} to={STAT_LINKS[c.label]} />)}
          </div>

          {(s.collection || s.attendance) && (
            <div className={`grid ${s.collection && s.attendance ? 'grid-main' : ''}`}>
              {s.collection && (
                <Card title="Fee collection vs expenses" sub="Last 6 months">
                  <BarChart data={s.collection} series={[{ key: 'value', label: 'Fee collected' }, { key: 'value2', label: 'Expenses' }]} format={(v) => pkr(v)} labelHeader="Month" />
                </Card>
              )}
              {s.attendance && (
                <Card title="Student attendance" sub={user.role === 'teacher' ? 'My classes · last 7 school days' : 'Whole school · last 7 school days'}>
                  {s.attendance.length ? <LineChart data={s.attendance} label="Present" /> : <Empty title="No attendance marked yet" />}
                </Card>
              )}
            </div>
          )}

          {user.role === 'teacher' && (
            <div className="grid grid-2">
              <Card title="Today’s periods" flush actions={<Link href="/me/timetable" className="btn btn-ghost btn-sm">Full timetable</Link>}>
                {l.todayPeriods?.length ? (
                  <ul className="list">
                    {l.todayPeriods.map((p) => (
                      <li key={p.period}>
                        <span className="badge badge-primary">P{p.period}</span>
                        <div style={{ flex: 1 }}><div className="cell-title">{p.subject || 'Free'}</div><div className="cell-sub">{p.section}{p.room ? ` · ${p.room}` : ''}</div></div>
                        <span className="small muted nowrap">{time(p.start_time)} – {time(p.end_time)}</span>
                      </li>
                    ))}
                  </ul>
                ) : <Empty icon="timetable" title="No periods today" />}
              </Card>
              <Card title="My classes" flush>
                <ul className="list">
                  {(l.mySections || []).map((sec) => (
                    <li key={sec.id}>
                      <div style={{ flex: 1 }}>
                        <div className="cell-title">{sec.label} {sec.is_class_teacher ? <Badge tone="primary">Class teacher</Badge> : null}</div>
                        <div className="cell-sub">{sec.strength} students</div>
                      </div>
                      {sec.marked_today ? <Badge tone="success">Marked</Badge> : <Link href={`/attendance?section=${sec.id}`} className="btn btn-secondary btn-sm">Mark</Link>}
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          )}

          <div className="grid grid-3">
            {l.strength && (
              <Card title="Students by class" sub="Active enrolment">
                <HBarList data={l.strength} />
              </Card>
            )}
            {l.recentPayments && (
              <Card title="Recent fee payments" flush actions={<Link href="/fees/collection" className="btn btn-ghost btn-sm">Report</Link>}>
                <ul className="list">
                  {l.recentPayments.map((p) => (
                    <li key={p.receipt_no}>
                      <div style={{ flex: 1, minWidth: 0 }}><div className="cell-title">{p.student}</div><div className="cell-sub">{p.receipt_no} · {monthLabel(p.month, false)} · {p.method}</div></div>
                      <b className="num nowrap">{pkr(p.amount)}</b>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {l.pendingLeaves && (
              <Card title="Leave requests awaiting approval" flush actions={<Link href="/leaves/review" className="btn btn-ghost btn-sm">Review</Link>}>
                {l.pendingLeaves.length ? (
                  <ul className="list">
                    {l.pendingLeaves.map((r) => (
                      <li key={r.id}>
                        <div style={{ flex: 1 }}><div className="cell-title">{r.applicant_name}</div><div className="cell-sub">{r.leave_type} · {date(r.from_date)}{r.to_date !== r.from_date ? ` – ${date(r.to_date)}` : ''}</div></div>
                        <Badge tone="neutral">{r.applicant_type}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : <Empty title="All caught up" icon="checkcircle" />}
              </Card>
            )}
            {l.overdue && (
              <Card title="Overdue books" flush>
                {l.overdue.length ? (
                  <ul className="list">{l.overdue.map((b) => <li key={b.id}><div style={{ flex: 1 }}><div className="cell-title">{b.title}</div><div className="cell-sub">{b.borrower}</div></div><Badge tone="danger">Due {date(b.due_date)}</Badge></li>)}</ul>
                ) : <Empty title="No overdue books" icon="checkcircle" />}
              </Card>
            )}
            {l.followUps && (
              <Card title="Admission follow-ups" flush actions={<Link href="/m/enquiries" className="btn btn-ghost btn-sm">All enquiries</Link>}>
                {l.followUps.length ? (
                  <ul className="list">{l.followUps.map((e) => <li key={e.id}><div style={{ flex: 1 }}><div className="cell-title">{e.student_name} <span className="muted small">({e.class_sought})</span></div><div className="cell-sub">{e.father_name} · {e.phone}</div></div><Badge>{e.status}</Badge></li>)}</ul>
                ) : <Empty title="No follow-ups" />}
              </Card>
            )}
            {l.routes && <Card title="Route occupancy" sub="Students / seats"><HBarList data={l.routes} capacityKey="capacity" /></Card>}
            {l.rooms && <Card title="Room occupancy" sub="Residents / beds"><HBarList data={l.rooms} capacityKey="capacity" /></Card>}
            <Events events={data.events} />
            <Notices notices={data.notices} />
          </div>
        </div>
      )}
    </>
  );
}
