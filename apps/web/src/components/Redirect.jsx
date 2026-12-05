'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loading } from './ui.jsx';

/** Client-side replace navigation (the App Router equivalent of <Navigate replace />). */
export default function Redirect({ to }) {
  const router = useRouter();
  useEffect(() => { router.replace(to); }, [router, to]);
  return <Loading label="Redirecting…" />;
}
