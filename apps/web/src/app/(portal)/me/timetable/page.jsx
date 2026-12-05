import Screen from '@/components/Screen';
import MyTimetable from '@/features/academics/MyTimetable';

export const metadata = { title: 'My timetable' };

export default function Page() {
  return <Screen path="/me/timetable"><MyTimetable /></Screen>;
}
