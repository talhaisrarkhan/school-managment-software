import Screen from '@/components/Screen';
import MarksEntry from '@/features/academics/MarksEntry';

export const metadata = { title: 'Marks entry' };

export default function Page() {
  return <Screen path="/exams/marks"><MarksEntry /></Screen>;
}
