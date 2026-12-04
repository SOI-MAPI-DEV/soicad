import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// SOICAD editor — Vite config.
// Pyodide loads from CDN at runtime; the worker is bundled via Vite's worker support.
export default defineConfig({
  plugins: [react()],
  worker: {
    // Classic workers so the Pyodide loader (importScripts) works in dev and build.
    format: 'iife',
  },
  server: {
    port: 5173,
    // Pyodide 0.26 runs without SharedArrayBuffer, so we avoid cross-origin
    // isolation — it would otherwise block loading the Pyodide CDN script
    // inside a classic worker.
    proxy: {
      // Backend (FastAPI) for DWG conversion and the Claude AI proxy.
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
