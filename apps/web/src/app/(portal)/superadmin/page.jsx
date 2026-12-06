import Screen from '@/components/Screen';
import SuperadminDashboard from '@/features/superadmin/SuperadminDashboard';

export const metadata = { title: 'Superadmin Overview' };

export default function Page() {
  return <Screen path="/superadmin"><SuperadminDashboard /></Screen>;
}
