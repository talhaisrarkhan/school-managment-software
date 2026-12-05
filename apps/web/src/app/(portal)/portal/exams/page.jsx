import Screen from '@/components/Screen';
import PortalExams from '@/features/portal/PortalExams';

export const metadata = { title: 'Date sheet' };

export default function Page() {
  return <Screen path="/portal/exams"><PortalExams /></Screen>;
}
