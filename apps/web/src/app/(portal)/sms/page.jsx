import Screen from '@/components/Screen';
import Sms from '@/features/comm/Sms';

export const metadata = { title: 'SMS alerts' };

export default function Page() {
  return <Screen path="/sms"><Sms /></Screen>;
}
