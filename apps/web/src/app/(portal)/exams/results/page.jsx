import Screen from '@/components/Screen';
import Results from '@/features/academics/Results';

export const metadata = { title: 'Results & DMC' };

export default function Page() {
  return <Screen path="/exams/results"><Results /></Screen>;
}
