import Screen from '@/components/Screen';
import PortalFees from '@/features/portal/PortalFees';

export const metadata = { title: 'Fee challans' };

export default function Page() {
  return <Screen path="/portal/fees"><PortalFees /></Screen>;
}
