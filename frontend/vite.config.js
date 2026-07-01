import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "cross-origin",
      "Cross-Origin-Embedder-Policy": "cross-origin",
    },
  },
  build: {
    outDir: "dist",
  },
})
