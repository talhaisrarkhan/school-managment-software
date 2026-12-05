import Screen from '@/components/Screen';
import Defaulters from '@/features/finance/Defaulters';

export const metadata = { title: 'Defaulters' };

export default function Page() {
  return <Screen path="/fees/defaulters"><Defaulters /></Screen>;
}
