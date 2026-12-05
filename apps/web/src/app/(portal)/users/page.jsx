import Screen from '@/components/Screen';
import Users from '@/features/people/Users';

export const metadata = { title: 'Users & logins' };

export default function Page() {
  return <Screen path="/users"><Users /></Screen>;
}
