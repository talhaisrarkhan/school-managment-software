import Screen from '@/components/Screen';
import Payroll from '@/features/finance/Payroll';

export const metadata = { title: 'Payroll' };

export default function Page() {
  return <Screen path="/payroll"><Payroll /></Screen>;
}
