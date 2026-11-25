import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const API_PORT = Number(process.env.API_PORT ?? 8787)

/**
 * The API host's own build of the admin dashboard (admin.html + src/admin/AdminApp.tsx). Live, the
 * dashboard is a page of the site (https://stayonthetangent.ca/admin, src/pages/AdminPage.tsx, in
 * the site's own build) and the API host redirects /admin there (ADMIN_SITE_URL). Without that
 * setting (local dev) the API host serves this build at /admin/ (ADMIN_DIST_DIR), with its own
 * sign-in, and every API call is same-origin. Both use the same shell and pages (AdminShell.tsx,
 * Dashboard.tsx).
 * `npm run build:admin` writes site/dist-admin/ (gitignored).
 *
 * - No public/ folder: the site's media, fonts and manifest stay out of this build.
 * - No env: the public site's VITE_API_ORIGIN / VITE_STATIC_SITE must never reach this bundle
 *   (src/lib/api.ts would then call another origin), so .env files are not read and only a
 *   prefix nothing uses is exposed.
 * - Dev: `npx vite --config vite.admin.config.ts` serves this build at
 *   http://localhost:5174/admin/admin.html and proxies /api to the dev API server, like
 *   vite.config.ts. The dev server's HTML fallback ignores `input`, so plain /admin/ there is the
 *   site's index.html (the site's /admin page), not this build.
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
