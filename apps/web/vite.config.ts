import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        // Vite's proxy does not pass a browser disconnect on to the API by itself.
        // Without this, closing the tab mid-search would leave the workflow running.
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq, _req, res) => {
            res.on('close', () => {
              if (!res.writableFinished) {
                proxyReq.destroy();
              }
            });
          });
        },
      },
    },
  },
});
