import Screen from '@/components/Screen';
import MyPayslips from '@/features/finance/MyPayslips';

export const metadata = { title: 'My payslips' };

export default function Page() {
  return <Screen path="/me/payslips"><MyPayslips /></Screen>;
}
