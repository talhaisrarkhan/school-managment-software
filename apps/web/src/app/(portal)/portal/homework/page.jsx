import Screen from '@/components/Screen';
import PortalHomework from '@/features/portal/PortalHomework';

export const metadata = { title: 'Homework' };

export default function Page() {
  return <Screen path="/portal/homework"><PortalHomework /></Screen>;
}
