import Screen from '@/components/Screen';
import Notices from '@/features/comm/Notices';

export const metadata = { title: 'Notice board' };

export default function Page() {
  return <Screen path="/notices"><Notices /></Screen>;
}
