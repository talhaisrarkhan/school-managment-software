import Providers from './providers';
import './globals.css';

export const metadata = {
  title: { default: 'Ilmora', template: '%s · Ilmora' },
  description: 'Dual-nature School & Academy Marketplace and complete Campus Management System.',
  applicationName: 'Ilmora',
  manifest: '/manifest.webmanifest',
  icons: { apple: '/icons/apple-touch-icon.png', icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/favicon-32.png', sizes: '32x32' }] },
};

export const viewport = {
  themeColor: '#0f5257',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700;800&family=JetBrains+Mono:wght@400;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
