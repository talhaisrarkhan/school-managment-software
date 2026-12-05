import Screen from '@/components/Screen';
import FeeChallans from '@/features/finance/FeeChallans';

export const metadata = { title: 'Collect fee' };

export default function Page() {
  return <Screen path="/fees/challans"><FeeChallans /></Screen>;
}
