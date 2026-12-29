import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
// Strictly compliant with Bilibili Toy packaging rules:
// - relative base './' for /toy/<slug>/ subpath hosting
// - sourcemap: false (no .map files)
// - assetsInlineLimit: 4096 (reduce fragmented small files)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    sourcemap: false,
    assetsInlineLimit: 4096,
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
})
