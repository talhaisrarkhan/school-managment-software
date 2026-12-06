'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import AppShell from '@/components/AppShell';
import Splash from '@/components/Splash';

/** Every signed-in screen: wait for the session, send visitors to /login, then render the shell. */
export default function PortalLayout({ children }) {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === 'anonymous') {
      const next = pathname && pathname !== '/dashboard' ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${next}`);
    }
  }, [status, pathname, router]);

  if (status !== 'ready') return <Splash label={status === 'anonymous' ? 'Redirecting to sign in…' : 'Opening your portal…'} />;
  return <AppShell>{children}</AppShell>;
}
