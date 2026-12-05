import Screen from '@/components/Screen';
import PortalLibrary from '@/features/portal/PortalLibrary';

export const metadata = { title: 'Library' };

export default function Page() {
  return <Screen path="/portal/library"><PortalLibrary /></Screen>;
}
