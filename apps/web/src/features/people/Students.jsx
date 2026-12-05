'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../lib/auth.jsx';
import ResourcePage from '../../components/ResourcePage.jsx';
import Icon from '../../components/Icon.jsx';

const COLUMNS = {
  default: ['admission_no', 'roll_no', 'name', 'father_name', 'section_id', 'phone', 'status'],
  transport: ['name', 'admission_no', 'section_id', 'route_id', 'phone'],
  warden: ['name', 'admission_no', 'section_id', 'room_id', 'phone'],
};

const TITLES = {
  transport: ['Students on routes', 'Students who use school transport'],
  warden: ['Hostel residents', 'Students living in the hostel'],
  teacher: ['My students', 'Students in the sections you teach'],
};

export default function Students() {
  const { user } = useAuth();
  const router = useRouter();
  const role = user.role;
  const [title, subtitle] = TITLES[role] || [];
  const isM = ['admin', 'principal'].includes(role);

  return (
    <ResourcePage
      res="students"
      title={title}
      subtitle={subtitle}
      columns={COLUMNS[role] || COLUMNS.default}
      onRowClick={(r) => router.push(`/students/${r.id}`)}
      hideAdd
      headerActions={(
        <>
          {['admin', 'principal', 'receptionist', 'teacher'].includes(role) && (
            <Link href="/students/cards" className="btn btn-secondary"><Icon name="idcard" /> ID cards</Link>
          )}
          {isM && <Link href="/students/promote" className="btn btn-secondary"><Icon name="graduation" /> Promote</Link>}
          {(isM || role === 'receptionist') && <Link href="/admission" className="btn btn-success"><Icon name="plus" /> New admission</Link>}
        </>
      )}
    />
  );
}
