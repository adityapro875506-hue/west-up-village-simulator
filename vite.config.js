import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths work on GitHub Pages sub-folders as well as at a domain root.
  base: './',
  build: {
    target: 'es2022',
    // Rapier ships its WebAssembly inside the JavaScript, so the bundle is large.
    chunkSizeWarningLimit: 3500,
  },
});
