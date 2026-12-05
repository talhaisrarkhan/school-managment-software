import Screen from '@/components/Screen';
import Timetable from '@/features/academics/Timetable';

export const metadata = { title: 'Timetable' };

export default function Page() {
  return <Screen path="/timetable"><Timetable /></Screen>;
}
