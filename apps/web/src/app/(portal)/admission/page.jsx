import Screen from '@/components/Screen';
import Admission from '@/features/people/Admission';

export const metadata = { title: 'New admission' };

export default function Page() {
  return <Screen path="/admission"><Admission /></Screen>;
}
