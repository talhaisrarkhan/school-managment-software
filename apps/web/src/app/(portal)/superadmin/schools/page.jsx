import Screen from '@/components/Screen';
import SuperadminSchools from '@/features/superadmin/SuperadminSchools';

export const metadata = { title: 'Schools & Approvals' };

export default function Page() {
  return <Screen path="/superadmin/schools"><SuperadminSchools /></Screen>;
}
