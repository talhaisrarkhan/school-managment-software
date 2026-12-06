import Screen from '@/components/Screen';
import InquiriesManager from '@/features/superadmin/SuperadminInquiries';

export const metadata = { title: 'Marketplace Inquiries' };

export default function Page() {
  return <Screen path="/superadmin/inquiries"><InquiriesManager scope="superadmin" /></Screen>;
}
