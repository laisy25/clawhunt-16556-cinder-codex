import { defineConfig } from 'vite';

// Relative base keeps the built reference runnable from a sub-path (for
// example a GitHub Pages project site) as well as from the repo root.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2500
  }
});
