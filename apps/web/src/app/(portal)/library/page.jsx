import Screen from '@/components/Screen';
import Library from '@/features/people/Library';

export const metadata = { title: 'Library' };

export default function Page() {
  return <Screen path="/library"><Library /></Screen>;
}
