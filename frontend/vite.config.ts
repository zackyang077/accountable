import {defineConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    proxy: {'/api': 'http://127.0.0.1:' + (process.env.ACCOUNTABLE_API_PORT || '8000')},
  },
  test: {environment: 'jsdom', globals: true, setupFiles: ['./src/test-setup.ts']},
});
