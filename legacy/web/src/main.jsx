import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

// The iOS/Android web views have no print dialog. Explain instead of silently doing nothing.
if (window.Capacitor?.isNativePlatform?.()) {
  window.print = () => window.dispatchEvent(new CustomEvent('app:toast', {
    detail: { kind: 'error', message: 'Printing is not available in the mobile app. Open this page in the web portal on a computer to print or save as PDF.' },
  }));
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline shell for the installable web app (skipped inside the native iOS/Android apps).
if ('serviceWorker' in navigator && import.meta.env.PROD && !window.Capacitor?.isNativePlatform?.()) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
