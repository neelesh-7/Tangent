import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

const API_PORT = Number(process.env.API_PORT ?? 8787)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      // API + video files are served by the Express server (server/index.ts).
      // changeOrigin false keeps the browser's Host, which the CSRF Origin check compares with
      // (server/devproxy.test.ts); the string shorthand would make every write a 403.
      '/api': { target: `http://localhost:${API_PORT}`, changeOrigin: false },
      '/media': `http://localhost:${API_PORT}`,
    },
  },
  // (The answer checker no longer ships @cortex-js/compute-engine — src/engine/latex/ replaced it —
  // so no manual chunk groups are needed.)
  build: {
    // MathLive (~800 kB, ~220 kB gzip) is one vendor chunk, loaded lazily by the math input only.
    chunkSizeWarningLimit: 850,
  },
  test: {
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
    environment: 'node',
    // registers the demo-lesson fixture skills (not part of the app's registry)
    setupFiles: ['src/test-setup.ts'],
  },
})
