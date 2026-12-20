import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Chuyển /api tới gateway 8080, nhờ cùng origin nên không cần CORS.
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
      '/api': { target: 'http://localhost:8080', changeOrigin: true },
    },
  },
});
