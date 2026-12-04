import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run dev:web` proxies /api to the API server on :5050.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:5050' } },
  build: { outDir: 'dist', chunkSizeWarningLimit: 900 },
});
