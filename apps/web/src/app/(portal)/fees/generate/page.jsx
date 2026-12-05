import Screen from '@/components/Screen';
import FeeGenerate from '@/features/finance/FeeGenerate';

export const metadata = { title: 'Generate challans' };

export default function Page() {
  return <Screen path="/fees/generate"><FeeGenerate /></Screen>;
}
