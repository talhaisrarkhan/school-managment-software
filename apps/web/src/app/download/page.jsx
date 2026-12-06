import { Suspense } from 'react';
import DownloadPage from '@/features/marketplace/DownloadPage';

export const metadata = {
  title: 'Download the app',
  description: 'Taleem360 for Windows, macOS, Linux, Android and iPhone, or straight in the browser: the same school, accounts and data everywhere.',
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DownloadPage />
    </Suspense>
  );
}
