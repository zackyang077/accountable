import {defineConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    cors: false,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:' + (process.env.ACCOUNTABLE_API_PORT || '8000'),
        // Preserve the browser-facing host and port for the API's origin check.
        changeOrigin: false,
      },
    },
  },
  test: {environment: 'jsdom', globals: true, setupFiles: ['./src/test-setup.ts']},
});
