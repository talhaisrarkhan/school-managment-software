import Screen from '@/components/Screen';
import Leaves from '@/features/comm/Leaves';

export const metadata = { title: 'Apply for leave' };

export default function Page() {
  return <Screen path="/leaves"><Leaves /></Screen>;
}
