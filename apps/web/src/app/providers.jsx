'use client';

import { useEffect } from 'react';
import { UiProvider } from '@/components/ui';
import { AuthProvider } from '@/lib/auth';
import { useCnSpotlight } from '@/lib/cn-motion';

/** Client-side context for every route: toasts/confirm dialogs and the signed-in session. */
export default function Providers({ children }) {
  useCnSpotlight();
  useEffect(() => {
    // The iOS/Android web views have no print dialog: explain instead of silently doing nothing.
    if (window.Capacitor?.isNativePlatform?.()) {
      window.print = () => window.dispatchEvent(new CustomEvent('app:toast', {
        detail: { kind: 'error', message: 'Printing is not available in the mobile app. Open this page in the web portal on a computer to print or save as PDF.' },
      }));
    }
  }, []);

  return (
    <UiProvider>
      <AuthProvider>{children}</AuthProvider>
    </UiProvider>
  );
}
