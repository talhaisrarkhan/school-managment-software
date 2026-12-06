'use client';

import { useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { date, num, today } from '../../lib/format.js';
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader, Stat } from '../../components/ui.jsx';
import { BarChart, HBarList } from '../../components/Charts.jsx';
import DataTable from '../../components/DataTable.jsx';
import { DocPage, PrintButton } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';

function downloadCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const csv = [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function SuperadminReports() {
  const { data, loading, error, reload } = useApi('/superadmin/reports');
  const [statusFilter, setStatusFilter] = useState('All');

  const s = data?.summary || {};
  const cities = data?.cityReport || [];
  const types = data?.typeReport || [];
  const schools = (data?.schoolsReport || []).filter((r) => statusFilter === 'All' || r.status === statusFilter);
  const inq = data?.inquiryStats || {};

  function exportCityCsv() {
    downloadCsv(
      `taleem360-city-report-${today()}.csv`,
      ['City', 'Province', 'Total Institutions', 'Approved', 'Pending', 'Suspended', 'Rejected', 'Schools', 'Academies', 'Colleges', 'Students', 'Staff', 'Inquiries'],
      cities.map((c) => [c.city, c.province, c.total, c.approved, c.pending, c.suspended, c.rejected, c.schools, c.academies, c.colleges, c.students, c.staff, c.inquiries]),
    );
  }

  function exportSchoolsCsv() {
    downloadCsv(
      `taleem360-institutions-${today()}.csv`,
      ['ID', 'Institution', 'Type', 'City', 'Province', 'Status', 'Students', 'Staff', 'Inquiries', 'Website', 'Admin Username', 'Registered'],
      schools.map((r) => [r.id, r.name, r.type, r.city, r.province, r.status, r.student_count, r.staff_count, r.inquiry_count, r.website, r.admin_username, r.created_at]),
    );
  }

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Platform Reports & Analytics"
          subtitle="City-wise institution density, onboarding funnel, student reach, and marketplace inquiry analytics"
          actions={(
            <div className="row">
              <button type="button" className="btn btn-secondary" disabled={!cities.length} onClick={exportCityCsv}>
                <Icon name="download" /> City CSV
              </button>
              <button type="button" className="btn btn-secondary" disabled={!schools.length} onClick={exportSchoolsCsv}>
                <Icon name="download" /> Institutions CSV
              </button>
              <PrintButton label="Print Report" className="btn btn-primary" />
            </div>
          )}
        />

        {error && <ErrorBox error={error} onRetry={reload} />}
        {loading && !data ? <Loading /> : data && (
          <div className="stack">
            <div className="grid grid-4 keep-2">
              <Stat label="Registered Institutions" value={num(s.totalSchools)} hint={`${num(s.approvedSchools)} approved · ${num(s.pendingSchools)} pending`} tone="primary" icon="building" />
              <Stat label="Approval Rate" value={`${s.approvalRate ?? 0}%`} hint={`${num(s.rejectedSchools)} declined · ${num(s.suspendedSchools)} suspended`} tone="success" icon="checkcircle" />
              <Stat label="Students & Staff" value={num(s.totalStudents)} hint={`${num(s.totalStaff)} faculty across ${num(s.totalCities)} cities`} tone="neutral" icon="students" />
              <Stat label="Marketplace Inquiries" value={num(inq.total)} hint={`${num(inq.openCount)} new · ${num(inq.contactedCount)} contacted · ${num(inq.resolvedCount)} resolved`} tone="warning" icon="inbox" />
            </div>

            <div className="grid grid-main">
              <Card title="City-wise Institutions & Inquiries" sub="Comparison across active cities">
                {cities.length ? (
                  <BarChart
                    data={cities.map((c) => ({ label: c.city, value: c.total, value2: c.inquiries }))}
                    series={[{ key: 'value', label: 'Institutions' }, { key: 'value2', label: 'Marketplace Inquiries' }]}
                    labelHeader="City"
                  />
                ) : <Empty title="No city data yet" />}
              </Card>
              <Card title="Breakdown by Institution Type" sub="Schools, academies, colleges & coaching centers">
                {types.length ? <HBarList data={types} /> : <Empty title="No type data yet" />}
              </Card>
            </div>

            <Card title="City-Wise Executive Breakdown" sub="Complete distribution of registered institutions, students, staff, and leads per city" flush>
              <DataTable
                rowKey="city"
                rows={cities}
                columns={[
                  { key: 'city', label: 'City', render: (c) => <><div className="cell-title">{c.city}</div><div className="cell-sub">{c.province}</div></> },
                  { key: 'total', label: 'Total', align: 'right', render: (c) => <b>{num(c.total)}</b> },
                  { key: 'approved', label: 'Approved', align: 'right', render: (c) => num(c.approved) },
                  { key: 'pending', label: 'Pending', align: 'right', render: (c) => num(c.pending) },
                  { key: 'schools', label: 'Schools', align: 'right', render: (c) => num(c.schools) },
                  { key: 'academies', label: 'Academies', align: 'right', render: (c) => num(c.academies) },
                  { key: 'students', label: 'Students', align: 'right', render: (c) => num(c.students) },
                  { key: 'staff', label: 'Staff', align: 'right', render: (c) => num(c.staff) },
                  { key: 'inquiries', label: 'Inquiries', align: 'right', render: (c) => num(c.inquiries) },
                ]}
              />
            </Card>

            <Card
              title="All Registered Institutions Ledger"
              sub="Every institution on Taleem360 with status and engagement metrics"
              flush
              actions={(
                <select className="input" style={{ width: 'auto', height: 34 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter report by status">
                  {['All', 'Approved', 'Pending', 'Suspended', 'Rejected'].map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              )}
            >
              <DataTable
                rows={schools}
                columns={[
                  { key: 'name', label: 'Institution', render: (r) => <><div className="cell-title">{r.name}</div><div className="cell-sub">{r.type} · {r.city}</div></> },
                  { key: 'status', label: 'Status', render: (r) => <Badge dot>{r.status}</Badge> },
                  { key: 'student_count', label: 'Students', align: 'right', render: (r) => num(r.student_count) },
                  { key: 'staff_count', label: 'Staff', align: 'right', render: (r) => num(r.staff_count) },
                  { key: 'inquiry_count', label: 'Inquiries', align: 'right', render: (r) => num(r.inquiry_count) },
                  { key: 'user_count', label: 'Logins', align: 'right', render: (r) => num(r.user_count) },
                  { key: 'created_at', label: 'Registered', render: (r) => date(r.created_at) },
                ]}
              />
            </Card>
          </div>
        )}
      </div>

      {data && (
        <div className="print-only">
          <DocPage
            title="Taleem360 Platform Analytics & City-Wise Report"
            subtitle={`Generated on ${today()} · Total Institutions: ${s.totalSchools} (${s.approvedSchools} Approved, ${s.pendingSchools} Pending)`}
          >
            <h3 style={{ marginBottom: 8 }}>City-Wise Breakdown</h3>
            <table>
              <thead>
                <tr><th>City</th><th>Total</th><th>Approved</th><th>Pending</th><th>Schools</th><th>Academies</th><th>Students</th><th>Staff</th><th>Inquiries</th></tr>
              </thead>
              <tbody>
                {cities.map((c) => (
                  <tr key={c.city}>
                    <td>{c.city}</td><td>{c.total}</td><td>{c.approved}</td><td>{c.pending}</td>
                    <td>{c.schools}</td><td>{c.academies}</td><td>{c.students}</td><td>{c.staff}</td><td>{c.inquiries}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h3 style={{ margin: '18px 0 8px' }}>Registered Institutions</h3>
            <table>
              <thead>
                <tr><th>#</th><th>Name</th><th>Type</th><th>City</th><th>Status</th><th>Students</th><th>Inquiries</th><th>Registered</th></tr>
              </thead>
              <tbody>
                {schools.map((r, i) => (
                  <tr key={r.id}>
                    <td>{i + 1}</td><td>{r.name}</td><td>{r.type}</td><td>{r.city}</td>
                    <td>{r.status}</td><td>{r.student_count}</td><td>{r.inquiry_count}</td><td>{date(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DocPage>
        </div>
      )}
    </>
  );
}
