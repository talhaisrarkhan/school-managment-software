'use client';

import { useMemo, useState } from 'react';
import { useAuth } from '../../lib/auth.jsx';
import { useApi } from '../../lib/hooks.js';
import { pkr, monthLabel, thisMonth, date, today } from '../../lib/format.js';
import { PageHeader, Card, Stat, Tabs, ErrorBox, Loading, Empty, Badge } from '../../components/ui.jsx';
import { BarChart, LineChart, HBarList } from '../../components/Charts.jsx';
import { PrintButton } from '../../components/Print.jsx';
import { MonthSelect, PrintHeader } from './shared.jsx';

const sumOf = (rows, k) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);
const pct = (v) => `${v}%`;

function FinanceTab({ data }) {
  const [month, setMonth] = useState(thisMonth());
  const { data: summary, loading } = useApi('/fees/summary', { month });
  const f = data.finance;
  const income = sumOf(f, 'income'); const expense = sumOf(f, 'expense');
  const cur = f[f.length - 1];
  const byClass = summary?.byClass || [];
  const billed = sumOf(byClass, 'billed'); const collected = sumOf(byClass, 'collected');
  return (
    <div className="stack">
      <div className="grid grid-4 keep-2">
        <Stat label="Income (12 months)" value={pkr(income)} hint="Fees + other income" tone="primary" icon="trendingup" />
        <Stat label="Expenses (12 months)" value={pkr(expense)} hint="Incl. salaries" tone="neutral" icon="trendingdown" />
        <Stat label="Net surplus" value={pkr(income - expense)} hint={income - expense < 0 ? 'Deficit' : 'Surplus'} tone={income - expense < 0 ? 'danger' : 'success'} icon="chart" />
        <Stat label={`Fees received (${cur.label})`} value={pkr(cur.fees)} tone="success" icon="cash" />
      </div>
      <Card title="Income vs expenses" sub="Last 12 months">
        <BarChart data={f.map((r) => ({ label: r.label, value: r.income, value2: r.expense }))} series={[{ key: 'value', label: 'Income' }, { key: 'value2', label: 'Expenses' }]} format={(v) => pkr(v)} labelHeader="Month" />
      </Card>
      <div className="grid grid-main">
        <Card title="Monthly statement" flush>
          <div className="table-wrap">
            <table className="table compact">
              <thead><tr><th>Month</th><th className="num">Fees</th><th className="num">Other income</th><th className="num">Expenses</th><th className="num">Net</th></tr></thead>
              <tbody>
                {f.map((r) => (
                  <tr key={r.month}>
                    <td>{monthLabel(r.month)}</td><td className="num">{pkr(r.fees)}</td><td className="num">{pkr(r.other)}</td><td className="num">{pkr(r.expense)}</td>
                    <td className="num" style={{ color: r.net < 0 ? 'var(--color-danger-700)' : undefined, fontWeight: 600 }}>{pkr(r.net)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td>Total</td><td className="num">{pkr(sumOf(f, 'fees'))}</td><td className="num">{pkr(sumOf(f, 'other'))}</td><td className="num">{pkr(expense)}</td><td className="num">{pkr(income - expense)}</td></tr></tfoot>
            </table>
          </div>
        </Card>
        <Card title="Expenses by category" sub="Last 12 months">
          {data.expenseByCategory.length ? <HBarList data={data.expenseByCategory} format={(v) => pkr(v)} /> : <Empty title="No expenses recorded" />}
        </Card>
      </div>
      <Card
        title="Fee recovery by class" sub={`Challans for ${monthLabel(month)}`} flush
        actions={<div className="no-print" style={{ minWidth: 180 }}><MonthSelect label="Fee month" value={month} onChange={setMonth} back={12} fwd={0} /></div>}
      >
        {loading && !summary ? <Loading /> : byClass.length ? (
          <div className="table-wrap">
            <table className="table compact">
              <thead><tr><th>Class</th><th className="num">Challans</th><th className="num">Paid</th><th className="num">Billed</th><th className="num">Collected</th><th className="num">Balance</th><th className="num">Recovery</th></tr></thead>
              <tbody>
                {byClass.map((r) => (
                  <tr key={r.class}>
                    <td>{r.class}</td><td className="num">{r.challans}</td><td className="num">{r.paid_count}</td><td className="num">{pkr(r.billed)}</td>
                    <td className="num">{pkr(r.collected)}</td><td className="num">{pkr(r.balance)}</td><td className="num">{r.billed ? Math.round((r.collected / r.billed) * 100) : 0}%</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td>Total</td><td className="num">{sumOf(byClass, 'challans')}</td><td className="num">{sumOf(byClass, 'paid_count')}</td><td className="num">{pkr(billed)}</td><td className="num">{pkr(collected)}</td><td className="num">{pkr(billed - collected)}</td><td className="num">{billed ? Math.round((collected / billed) * 100) : 0}%</td></tr></tfoot>
            </table>
          </div>
        ) : <Empty title={`No challans for ${monthLabel(month)}`} />}
      </Card>
    </div>
  );
}

function StudentsTab({ data }) {
  const s = data.strength;
  const total = sumOf(s, 'total'); const boys = sumOf(s, 'boys'); const girls = sumOf(s, 'girls');
  const admissions = sumOf(data.admissions, 'value');
  return (
    <div className="stack">
      <div className="grid grid-4 keep-2">
        <Stat label="Active students" value={total.toLocaleString()} tone="primary" icon="students" />
        <Stat label="Boys" value={boys.toLocaleString()} hint={total ? `${Math.round((boys / total) * 100)}%` : undefined} tone="neutral" icon="user" />
        <Stat label="Girls" value={girls.toLocaleString()} hint={total ? `${Math.round((girls / total) * 100)}%` : undefined} tone="neutral" icon="user" />
        <Stat label="Admissions (12 months)" value={admissions} tone="success" icon="plus" />
      </div>
      <Card title="Enrolment by class" sub="Boys and girls">
        <BarChart data={s.map((r) => ({ label: r.class.replace('Class ', ''), value: r.boys || 0, value2: r.girls || 0 }))} series={[{ key: 'value', label: 'Boys' }, { key: 'value2', label: 'Girls' }]} labelHeader="Class" />
      </Card>
      <div className="grid grid-3">
        <Card title="Strength by class" flush>
          <div className="table-wrap">
            <table className="table compact">
              <thead><tr><th>Class</th><th className="num">Boys</th><th className="num">Girls</th><th className="num">Total</th></tr></thead>
              <tbody>{s.map((r) => <tr key={r.class}><td>{r.class}<div className="cell-sub">{r.level}</div></td><td className="num">{r.boys || 0}</td><td className="num">{r.girls || 0}</td><td className="num"><b>{r.total}</b></td></tr>)}</tbody>
              <tfoot><tr><td>Total</td><td className="num">{boys}</td><td className="num">{girls}</td><td className="num">{total}</td></tr></tfoot>
            </table>
          </div>
        </Card>
        <Card title="New admissions" sub="By month">
          <BarChart data={data.admissions} series={[{ key: 'value', label: 'Admissions' }]} labelHeader="Month" height={220} />
        </Card>
        <div className="stack">
          <Card title="Students by status">
            <HBarList data={data.statusCounts} />
          </Card>
          <Card title="Fee concessions" sub="Active students">
            {data.concessions.length ? <HBarList data={data.concessions} /> : <Empty title="No concessions" />}
          </Card>
        </div>
      </div>
    </div>
  );
}

function AttendanceTab({ data }) {
  const low = data.classAttendance.filter((r) => r.value < 85);
  const last = data.attendance[data.attendance.length - 1];
  return (
    <div className="stack">
      <div className="grid grid-3">
        <Stat label={`Attendance (${last?.label || '—'})`} value={last ? `${last.value}%` : '—'} tone="primary" icon="attendance" />
        <Stat label="Sections this month" value={data.classAttendance.length} tone="neutral" icon="layers" />
        <Stat label="Sections below 85%" value={low.length} hint={low.length ? 'Need follow-up' : 'All on track'} tone={low.length ? 'warning' : 'success'} icon="alert" />
      </div>
      <div className="grid grid-main">
        <Card title="Monthly attendance" sub="Whole school · last 6 months">
          <LineChart data={data.attendance.filter((r) => r.value > 0)} label="Present" labelHeader="Month" />
        </Card>
        <Card title="By section" sub={`${monthLabel(thisMonth())} · lowest first`}>
          {data.classAttendance.length ? <HBarList data={data.classAttendance} format={pct} /> : <Empty title="No attendance this month" />}
        </Card>
      </div>
    </div>
  );
}

function ExamsTab({ data }) {
  const e = data.exam;
  if (!e || !e.sections.length) return <Card><Empty icon="exam" title="No exam results yet" /></Card>;
  const appeared = sumOf(e.sections, 'appeared'); const passed = sumOf(e.sections, 'passed');
  return (
    <div className="stack">
      <div className="grid grid-3">
        <Stat label="Exam" value={e.name} tone="primary" icon="exam" />
        <Stat label="Appeared" value={appeared} tone="neutral" icon="students" />
        <Stat label="Overall pass rate" value={appeared ? `${Math.round((passed / appeared) * 100)}%` : '—'} hint={`${passed} passed`} tone="success" icon="award" />
      </div>
      <div className="grid grid-main">
        <Card title="Section results" flush>
          <div className="table-wrap">
            <table className="table compact">
              <thead><tr><th>Section</th><th className="num">Appeared</th><th className="num">Passed</th><th className="num">Pass %</th><th className="num">Average</th></tr></thead>
              <tbody>
                {e.sections.map((r) => (
                  <tr key={r.label}>
                    <td>{r.label}</td><td className="num">{r.appeared}</td><td className="num">{r.passed}</td>
                    <td className="num">{r.passPct}%{r.passPct < 70 ? <> <Badge tone="warning">Low</Badge></> : null}</td><td className="num">{r.average}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Pass rate by section">
          <HBarList data={[...e.sections].sort((a, b) => a.passPct - b.passPct).map((r) => ({ label: r.label, value: r.passPct }))} format={pct} />
        </Card>
      </div>
    </div>
  );
}

export default function Reports() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi('/reports/overview');
  const [tab, setTab] = useState('finance');
  const tabs = useMemo(() => (data?.strength
    ? [{ value: 'finance', label: 'Finance' }, { value: 'students', label: 'Students' }, { value: 'attendance', label: 'Attendance' }, { value: 'exams', label: 'Exams' }]
    : [{ value: 'finance', label: 'Finance' }]), [data]);
  const title = tabs.find((t) => t.value === tab)?.label || 'Finance';

  return (
    <>
      <PrintHeader title={`${title} report`} subtitle={`Printed ${date(today())}`} />
      <PageHeader title="Reports" subtitle={user.role === 'accountant' ? 'Income, expenses and fee recovery' : 'Finance, enrolment, attendance and exam results at a glance'} actions={<PrintButton label="Print report" />} />
      {tabs.length > 1 && <Tabs tabs={tabs} value={tab} onChange={setTab} />}
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && (
        <>
          {tab === 'finance' && <FinanceTab data={data} />}
          {tab === 'students' && data.strength && <StudentsTab data={data} />}
          {tab === 'attendance' && data.attendance && <AttendanceTab data={data} />}
          {tab === 'exams' && data.strength && <ExamsTab data={data} />}
        </>
      )}
    </>
  );
}
