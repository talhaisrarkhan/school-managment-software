import Screen from '@/components/Screen';
import Collection from '@/features/finance/Collection';

export const metadata = { title: 'Collection report' };

export default function Page() {
  return <Screen path="/fees/collection"><Collection /></Screen>;
}
