import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: '127.0.0.1',
    proxy: {
      '/api': { target: 'http://127.0.0.1:3001', changeOrigin: false },
    },
  },
  build: {
    chunkSizeWarningLimit: 4000,
    // Sem o relatório de tempo por plugin no fim do build (polui a janela do GeekCode.exe).
    rolldownOptions: { checks: { pluginTimings: false } },
  },
});
