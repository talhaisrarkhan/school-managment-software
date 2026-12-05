import Screen from '@/components/Screen';
import PortalHome from '@/features/portal/PortalHome';

export const metadata = { title: 'My portal' };

export default function Page() {
  return <Screen path="/portal"><PortalHome /></Screen>;
}
