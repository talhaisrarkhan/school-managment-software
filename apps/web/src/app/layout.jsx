import { Inter, Outfit } from 'next/font/google';
import Providers from './providers';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit', display: 'swap' });

export const metadata = {
  title: { default: 'Taleem360', template: '%s · Taleem360' },
  description: 'School & college management: admissions, attendance, exams, fees, payroll and parent portal.',
  applicationName: 'Taleem360',
  manifest: '/manifest.webmanifest',
  icons: { apple: '/icons/apple-touch-icon.png', icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/favicon-32.png', sizes: '32x32' }] },
};

export const viewport = {
  themeColor: '#353fd7',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
