'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, homeFor } from '@/lib/auth';
import { canOpen } from '@/lib/routes';
import Login from '@/features/Login';
import Splash from '@/components/Splash';

/** Only accept in-app paths for ?next= so the login page cannot be used as an open redirect. */
const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : null);

export default function LoginGate() {
  const { status, user } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));

  useEffect(() => {
    if (status === 'ready') router.replace(next && canOpen(next, user.role) ? next : homeFor(user.role));
  }, [status, user, next, router]);

  if (status === 'anonymous') return <Login />;
  return <Splash label={status === 'ready' ? 'Signing you in…' : 'Loading…'} />;
}
