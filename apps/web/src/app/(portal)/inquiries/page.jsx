import Screen from '@/components/Screen';
import InquiriesManager from '@/features/superadmin/SuperadminInquiries';

export const metadata = { title: 'School Inquiries' };

export default function Page() {
  return <Screen path="/inquiries"><InquiriesManager scope="school" /></Screen>;
}
