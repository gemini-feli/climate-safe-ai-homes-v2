import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // The dev server stays at the site root. The production build uses relative
  // asset paths so frontend/rag-assistant/ works wherever the site is served
  // from (Live Server at the repo root on 5501, or frontend/ as the root).
  base: command === 'serve' ? '/' : './',
  build: {
    outDir: '../../frontend/rag-assistant',
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
}))
