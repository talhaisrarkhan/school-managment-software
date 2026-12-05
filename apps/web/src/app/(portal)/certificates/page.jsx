import Screen from '@/components/Screen';
import Certificates from '@/features/people/Certificates';

export const metadata = { title: 'Certificates' };

export default function Page() {
  return <Screen path="/certificates"><Certificates /></Screen>;
}
