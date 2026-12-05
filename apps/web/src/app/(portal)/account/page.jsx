import Screen from '@/components/Screen';
import Account from '@/features/Account';

export const metadata = { title: 'My account' };

export default function Page() {
  return <Screen path="/account"><Account /></Screen>;
}
