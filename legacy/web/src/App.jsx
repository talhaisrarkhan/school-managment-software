import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth.jsx';
import { UiProvider, Loading, Card, Empty, PageHeader } from './components/ui.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Account from './pages/Account.jsx';
import ResourcePage from './components/ResourcePage.jsx';

const M = ['admin', 'principal'];
const STAFF = ['admin', 'principal', 'teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden'];
const FAMILY = ['student', 'parent'];
const EVERYONE = [...STAFF, ...FAMILY];

const page = (loader) => lazy(loader);
// route path → [component, roles allowed]
const ROUTES = [
  // academics
  ['/timetable', page(() => import('./pages/academics/Timetable.jsx')), [...M, 'teacher']],
  ['/me/timetable', page(() => import('./pages/academics/MyTimetable.jsx')), ['teacher']],
  ['/attendance', page(() => import('./pages/academics/Attendance.jsx')), [...M, 'teacher']],
  ['/attendance/report', page(() => import('./pages/academics/AttendanceReport.jsx')), [...M, 'teacher']],
  ['/attendance/staff', page(() => import('./pages/academics/StaffAttendance.jsx')), M],
  ['/exams/marks', page(() => import('./pages/academics/MarksEntry.jsx')), [...M, 'teacher']],
  ['/exams/results', page(() => import('./pages/academics/Results.jsx')), [...M, 'teacher']],
  // finance
  ['/fees/challans', page(() => import('./pages/finance/FeeChallans.jsx')), [...M, 'accountant']],
  ['/fees/generate', page(() => import('./pages/finance/FeeGenerate.jsx')), ['admin', 'accountant']],
  ['/fees/defaulters', page(() => import('./pages/finance/Defaulters.jsx')), [...M, 'accountant', 'receptionist']],
  ['/fees/collection', page(() => import('./pages/finance/Collection.jsx')), [...M, 'accountant']],
  ['/payroll', page(() => import('./pages/finance/Payroll.jsx')), [...M, 'accountant']],
  ['/me/payslips', page(() => import('./pages/finance/MyPayslips.jsx')), STAFF.filter((r) => r !== 'admin')],
  ['/reports', page(() => import('./pages/finance/Reports.jsx')), [...M, 'accountant']],
  // people & administration
  ['/students', page(() => import('./pages/people/Students.jsx')), [...M, 'receptionist', 'accountant', 'teacher', 'transport', 'warden', 'librarian']],
  ['/students/:id', page(() => import('./pages/people/StudentProfile.jsx')), [...M, 'receptionist', 'accountant', 'teacher', 'transport', 'warden', 'librarian']],
  ['/admission', page(() => import('./pages/people/Admission.jsx')), [...M, 'receptionist']],
  ['/students/promote', page(() => import('./pages/people/Promote.jsx')), M],
  ['/students/cards', page(() => import('./pages/people/Cards.jsx')), [...M, 'receptionist', 'teacher']],
  ['/certificates', page(() => import('./pages/people/Certificates.jsx')), [...M, 'receptionist']],
  ['/library', page(() => import('./pages/people/Library.jsx')), [...M, 'librarian']],
  ['/users', page(() => import('./pages/people/Users.jsx')), ['admin']],
  ['/settings', page(() => import('./pages/people/Settings.jsx')), M],
  // communication
  ['/notices', page(() => import('./pages/comm/Notices.jsx')), EVERYONE],
  ['/sms', page(() => import('./pages/comm/Sms.jsx')), [...M, 'receptionist']],
  ['/leaves', page(() => import('./pages/comm/Leaves.jsx')), EVERYONE.filter((r) => !M.includes(r))],
  ['/leaves/review', page(() => import('./pages/comm/LeavesReview.jsx')), M],
  ['/complaints', page(() => import('./pages/comm/Complaints.jsx')), FAMILY],
  // student & parent portal
  ['/portal', page(() => import('./pages/portal/PortalHome.jsx')), FAMILY],
  ['/portal/attendance', page(() => import('./pages/portal/PortalAttendance.jsx')), FAMILY],
  ['/portal/timetable', page(() => import('./pages/portal/PortalTimetable.jsx')), FAMILY],
  ['/portal/homework', page(() => import('./pages/portal/PortalHomework.jsx')), FAMILY],
  ['/portal/results', page(() => import('./pages/portal/PortalResults.jsx')), FAMILY],
  ['/portal/exams', page(() => import('./pages/portal/PortalExams.jsx')), FAMILY],
  ['/portal/fees', page(() => import('./pages/portal/PortalFees.jsx')), FAMILY],
  ['/portal/library', page(() => import('./pages/portal/PortalLibrary.jsx')), FAMILY],
];

function NoAccess() {
  return (
    <>
      <PageHeader title="Not available" />
      <Card><Empty icon="lock" title="This page is not part of your portal">Use the menu to find the screens available to your role.</Empty></Card>
    </>
  );
}

function Guard({ roles, children }) {
  const { user } = useAuth();
  return roles.includes(user.role) ? children : <NoAccess />;
}

function ModulePage() {
  const { res } = useParams();
  return <ResourcePage res={res} />;
}

function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <Card><Empty icon="search" title="We couldn’t find that page">Check the address or pick a screen from the menu.</Empty></Card>
    </>
  );
}

function Shell() {
  const { status, user } = useAuth();
  if (status === 'loading') return <Loading label="Opening your portal…" />;
  if (!user) return <Login />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="/account" element={<Account />} />
        <Route path="/m/:res" element={<Guard roles={STAFF}><ModulePage /></Guard>} />
        {ROUTES.map(([path, Comp, roles]) => (
          <Route key={path} path={path} element={<Guard roles={roles}><Suspense fallback={<Loading />}><Comp /></Suspense></Guard>} />
        ))}
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <UiProvider>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </UiProvider>
    </BrowserRouter>
  );
}
