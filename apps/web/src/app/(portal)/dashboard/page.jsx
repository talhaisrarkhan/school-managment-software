import Screen from '@/components/Screen';
import Dashboard from '@/features/Dashboard';

export const metadata = { title: 'Dashboard' };

export default function Page() {
  return <Screen path="/dashboard"><Dashboard /></Screen>;
}
