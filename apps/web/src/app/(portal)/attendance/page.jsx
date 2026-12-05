import Screen from '@/components/Screen';
import Attendance from '@/features/academics/Attendance';

export const metadata = { title: 'Mark attendance' };

export default function Page() {
  return <Screen path="/attendance"><Attendance /></Screen>;
}
