import Screen from '@/components/Screen';
import Complaints from '@/features/comm/Complaints';

export const metadata = { title: 'Complaints & feedback' };

export default function Page() {
  return <Screen path="/complaints"><Complaints /></Screen>;
}
