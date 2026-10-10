import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
      '/config': { target: 'http://localhost:3000', changeOrigin: true },
      '/api-docs': { target: 'http://localhost:3000', changeOrigin: true },
      '/login': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass(req) {
          if (req.method === 'GET' || req.method === 'HEAD') return '/index.html';
        },
      },
      '/logout': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass(req) {
          if (req.method === 'GET' || req.method === 'HEAD') return '/index.html';
        },
      },
    },
  },
});
