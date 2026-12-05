import Screen from '@/components/Screen';
import Settings from '@/features/people/Settings';

export const metadata = { title: 'Settings' };

export default function Page() {
  return <Screen path="/settings"><Settings /></Screen>;
}
