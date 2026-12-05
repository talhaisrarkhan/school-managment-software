import Screen from '@/components/Screen';
import Cards from '@/features/people/Cards';

export const metadata = { title: 'ID cards & slips' };

export default function Page() {
  return <Screen path="/students/cards"><Cards /></Screen>;
}
