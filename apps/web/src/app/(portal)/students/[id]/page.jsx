import Screen from '@/components/Screen';
import StudentProfile from '@/features/people/StudentProfile';

export const metadata = { title: 'Student profile' };

export default function Page() {
  return <Screen path="/students/[id]"><StudentProfile /></Screen>;
}
