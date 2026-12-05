import Screen from '@/components/Screen';
import Reports from '@/features/finance/Reports';

export const metadata = { title: 'Reports' };

export default function Page() {
  return <Screen path="/reports"><Reports /></Screen>;
}
