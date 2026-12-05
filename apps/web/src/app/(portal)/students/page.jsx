import Screen from '@/components/Screen';
import Students from '@/features/people/Students';

export const metadata = { title: 'Students' };

export default function Page() {
  return <Screen path="/students"><Students /></Screen>;
}
