import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Three.js for 3D cell rendering (Explore Lab)
          if (id.includes('node_modules/three')) {
            return 'three';
          }
          // Recharts for all data visualization (Analytics, Triage)
          if (id.includes('node_modules/recharts') || id.includes('node_modules/victory-')) {
            return 'recharts';
          }
          // Core vendor libs
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/framer-motion')) {
            return 'vendor-framer';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
        },
      },
    },
  },
})
