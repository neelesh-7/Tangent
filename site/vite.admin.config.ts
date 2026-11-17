import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const API_PORT = Number(process.env.API_PORT ?? 8787)

/**
 * The admin dashboard (admin.html + src/admin/), a separate build from the public site.
 * `npm run build:admin` writes site/dist-admin/ (gitignored). Only the API host serves it, at
 * /admin/ (ADMIN_DIST_DIR), so every API call is same-origin.
 *
 * - No public/ folder: the site's media, fonts and manifest stay out of this build.
 * - No env: the public site's VITE_API_ORIGIN / VITE_STATIC_SITE must never reach this bundle
 *   (src/lib/api.ts would then call another origin), so .env files are not read and only a
 *   prefix nothing uses is exposed.
 * - Dev: `npx vite --config vite.admin.config.ts` serves http://localhost:5174/admin/ and
 *   proxies /api to the dev API server, like vite.config.ts.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/admin/',
  publicDir: false,
  envDir: false,
  envPrefix: 'TANGENT_ADMIN_BUILD_',
  server: {
    port: 5174,
    proxy: {
      '/api': { target: `http://localhost:${API_PORT}`, changeOrigin: false },
    },
  },
  build: {
    outDir: 'dist-admin',
    emptyOutDir: true,
    // the course plan pulls in the lesson content (and KaTeX) for the slot picker
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      input: fileURLToPath(new URL('./admin.html', import.meta.url)),
    },
  },
})
