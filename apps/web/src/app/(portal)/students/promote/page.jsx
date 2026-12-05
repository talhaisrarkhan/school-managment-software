import Screen from '@/components/Screen';
import Promote from '@/features/people/Promote';

export const metadata = { title: 'Promote students' };

export default function Page() {
  return <Screen path="/students/promote"><Promote /></Screen>;
}
