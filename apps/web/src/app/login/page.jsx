import { Suspense } from 'react';
import LoginGate from './LoginGate';

export const metadata = { title: 'Sign in' };

export default function Page() {
  return <Suspense><LoginGate /></Suspense>;
}
