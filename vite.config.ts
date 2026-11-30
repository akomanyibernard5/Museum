import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite config. Three.js and the React Three libraries go in their own chunks
// so the browser can cache them separately from our own code.
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei'],
        },
      },
    },
  },
});
