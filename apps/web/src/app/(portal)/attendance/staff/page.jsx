import Screen from '@/components/Screen';
import StaffAttendance from '@/features/academics/StaffAttendance';

export const metadata = { title: 'Staff attendance' };

export default function Page() {
  return <Screen path="/attendance/staff"><StaffAttendance /></Screen>;
}
