import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Pin to IPv4 loopback: on Windows "localhost" can resolve to ::1 only,
  // which browsers trying 127.0.0.1 can't reach. Still local-only.
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: {
    rolldownOptions: {
      output: {
        // three gets its own chunk so the 350kb-gzip budget (which excludes
        // three) can be read straight off the build output.
        codeSplitting: {
          groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }],
        },
      },
    },
    // three alone is ~700kb minified; everything else stays far below this.
    chunkSizeWarningLimit: 800,
  },
});
