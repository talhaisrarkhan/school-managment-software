import Screen from '@/components/Screen';
import PortalTimetable from '@/features/portal/PortalTimetable';

export const metadata = { title: 'Timetable' };

export default function Page() {
  return <Screen path="/portal/timetable"><PortalTimetable /></Screen>;
}
