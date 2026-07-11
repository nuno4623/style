import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Frontend dev server. /api and /outputs are proxied to the Express backend
// so the browser only ever talks to one origin during development.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8787',
      '/outputs': 'http://localhost:8787',
    },
  },
})
