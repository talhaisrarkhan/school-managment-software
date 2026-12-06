import Screen from '@/components/Screen';
import SuperadminReports from '@/features/superadmin/SuperadminReports';

export const metadata = { title: 'Platform Reports' };

export default function Page() {
  return <Screen path="/superadmin/reports"><SuperadminReports /></Screen>;
}
