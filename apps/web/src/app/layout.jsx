import Providers from './providers';
import './globals.css';
import { DEFAULT_THEME, THEME_BOOT_SCRIPT } from '@/lib/theme-boot';

export const metadata = {
  title: { default: 'Taleem360', template: '%s · Taleem360' },
  description: 'Dual-nature School & Academy Marketplace and complete Campus Management System.',
  applicationName: 'Taleem360',
  manifest: '/manifest.webmanifest',
  icons: { apple: '/icons/apple-touch-icon.png', icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/favicon-32.png', sizes: '32x32' }] },
};

export const viewport = {
  themeColor: '#050303',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    // The boot script rewrites data-theme/data-accent before paint, hence suppressHydrationWarning on <html>.
    <html lang="en" data-theme={DEFAULT_THEME.mode} data-accent={DEFAULT_THEME.accent} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@300;400;500&family=Inter:wght@400;500;600;700&family=Manrope:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
