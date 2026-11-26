import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const API_PORT = Number(process.env.API_PORT ?? 8787)

/**
 * Dev only: /admin is a page of this app (src/pages/AdminPage.tsx), but Vite's dev server would
 * answer /admin with admin.html (the API host's own dashboard build, vite.admin.config.ts), since
 * it serves <path>.html when that file exists. Serve the app there instead, as the live site does.
 */
function adminRouteInDev(): Plugin {
  return {
    name: 'tangent-admin-route-in-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && /^\/admin(?:[?#]|$)/.test(req.url)) req.url = `/${req.url.slice('/admin'.length)}`
        next()
      })
    },
  }
}

// https://vite.dev/config/
// The build commit for the admin dashboard's "Course as of commit ..." line comes in as
// VITE_BUILD_COMMIT (scripts/deploy-pages.mjs sets it; Vite exposes VITE_* variables as is).
export default defineConfig({
  plugins: [react(), tailwindcss(), adminRouteInDev()],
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
    // vitest hands every other .css import over empty; src/formControls.test.ts reads the tokens and
    // form-control rules from these two files itself (as ?raw, so nothing is compiled)
    css: { include: [/[\\/]src[\\/](?:index|components[\\/]math[\\/]math-input)\.css(?:\?|$)/] },
  },
})
