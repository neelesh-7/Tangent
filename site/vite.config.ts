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
      '/api': `http://localhost:${API_PORT}`,
      '/media': `http://localhost:${API_PORT}`,
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // The answer checker's maths engine (~5 MB) gets its own long-cached chunk. It is only
            // loaded by the practice/quiz/review/worksheet pages (via src/engine/api.ts), never on
            // first paint, and app deploys don't invalidate it.
            { name: 'compute-engine', test: /node_modules[\\/]@cortex-js[\\/]compute-engine[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
    environment: 'node',
  },
})
