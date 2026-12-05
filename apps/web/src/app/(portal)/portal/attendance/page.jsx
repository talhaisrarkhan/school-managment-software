import Screen from '@/components/Screen';
import PortalAttendance from '@/features/portal/PortalAttendance';

export const metadata = { title: 'Attendance' };

export default function Page() {
  return <Screen path="/portal/attendance"><PortalAttendance /></Screen>;
}
