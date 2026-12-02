import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Không qua gateway: gọi thẳng từng service qua proxy của Vite (tránh CORS).
// Thứ tự quan trọng: /api/v1/auth phải đứng trước /api/v1.
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 700, // hls.js ~600 kB, tách chunk riêng
    rollupOptions: { output: { manualChunks: { hls: ['hls.js'], vendor: ['react', 'react-dom', 'react-router-dom', 'axios'] } } },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/v1/auth': { target: 'http://localhost:8081', changeOrigin: true },
      '/api/v1': { target: 'http://localhost:8082', changeOrigin: true },
    },
  },
});
