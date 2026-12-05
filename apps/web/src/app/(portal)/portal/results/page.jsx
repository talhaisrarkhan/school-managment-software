import Screen from '@/components/Screen';
import PortalResults from '@/features/portal/PortalResults';

export const metadata = { title: 'Results' };

export default function Page() {
  return <Screen path="/portal/results"><PortalResults /></Screen>;
}
