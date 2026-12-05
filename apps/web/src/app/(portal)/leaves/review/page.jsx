import Screen from '@/components/Screen';
import LeavesReview from '@/features/comm/LeavesReview';

export const metadata = { title: 'Leave requests' };

export default function Page() {
  return <Screen path="/leaves/review"><LeavesReview /></Screen>;
}
