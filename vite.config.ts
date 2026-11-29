import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/season-wheel-card.ts', import.meta.url)),
      name: 'SeasonWheelCard',
      formats: ['iife'],
      fileName: () => 'season-wheel-card.js',
    },
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    minify: 'esbuild',
  },
});
