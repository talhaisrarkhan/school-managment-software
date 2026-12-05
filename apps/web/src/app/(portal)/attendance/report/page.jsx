import Screen from '@/components/Screen';
import AttendanceReport from '@/features/academics/AttendanceReport';

export const metadata = { title: 'Attendance register' };

export default function Page() {
  return <Screen path="/attendance/report"><AttendanceReport /></Screen>;
}
