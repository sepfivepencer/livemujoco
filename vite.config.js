import { defineConfig } from 'vite';

// `base: './'` makes the build work on GitHub Pages (any sub-path) and from a plain static server.
export default defineConfig({
  base: './',
  optimizeDeps: { exclude: ['@mujoco/mujoco'] },
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
