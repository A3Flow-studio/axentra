import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (!norm.includes('/node_modules/')) return;
          if (norm.includes('/motion/') || norm.includes('/framer-motion/')) {
            return 'vendor-motion';
          }
          if (norm.includes('/i18next') || norm.includes('/react-i18next/')) {
            return 'vendor-i18n';
          }
          if (norm.includes('/react-router')) {
            return 'vendor-router';
          }
          if (
            norm.includes('/react-dom/') ||
            norm.includes('/react/') ||
            norm.includes('/scheduler/')
          ) {
            return 'vendor-react';
          }
        },
      },
    },
  },
});
