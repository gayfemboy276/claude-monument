import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Pin to IPv4 loopback: on Windows "localhost" can resolve to ::1 only,
  // which browsers trying 127.0.0.1 can't reach. Still local-only.
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
