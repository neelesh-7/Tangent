# Tangent server

Express 5 + `node:sqlite`. Serves `/api/*` (accounts and progress sync), `/media/*`
(lesson videos, posters and captions, with HTTP Range support for seeking) and, in
production, the built SPA from `dist/` with history-API fallback.

Requires **Node 22.5+** (`node:sqlite` is built in, so there is no native build step). Developed on Node 25.

## Running

```sh
npm run dev       # Vite on :5173 + API on :8787 (Vite proxies /api and /media)
npm run dev:api   # API only, restarts when files change
npm run build     # typecheck + bundle into dist/
npm start         # production: API + media + dist/ on :8787
npx vitest run server
```

`createApp(opts)` in `index.ts` builds the app without listening, which is how the tests mount it.

## Environment

| Variable | Default | Notes |
|---|---|---|
| `API_PORT` / `PORT` | `8787` | `API_PORT` wins. Vite reads `API_PORT` for its proxy too. |
| `HOST` | all interfaces | e.g. `127.0.0.1` when behind a local reverse proxy. |
| `NODE_ENV=production` or `--prod` | dev | Production serves `dist/` and turns on Secure cookies. |
| `DB_PATH` | `site/data/tangent.db` | The directory is created if needed. Relative paths resolve from `site/`. |
| `MEDIA_DIR` | `site/media` | |
| `DIST_DIR` | `site/dist` | |
| `TRUST_PROXY` | off | Express `trust proxy`: `true`, a hop count (`1`), or `loopback` / CIDR list. Set it behind a proxy or CDN so rate limits see real client IPs. |
| `COOKIE_SECURE` | on in production | `0` lets you run the production build over plain HTTP on a LAN. Never turn it off on the public site. |
| `SIGNUP_LIMIT_PER_HOUR` | `300` | Successful sign-ups per IP per hour. A whole school signing up from one network shares one IP, which is why the default is high. |
| `CSP_MEDIA_ORIGINS` | none | Space-separated origins added to the CSP's `media-src` and `img-src`, e.g. `https://media.example.com` when videos and posters come from a CDN. |

## Security headers

Every response gets `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN` and a
`Content-Security-Policy` (`csp.ts`): scripts from this origin only, plus a `sha256` hash of each inline
`<script>` found in the built `dist/index.html` (the theme script; recomputed when the file changes, so
nothing to update by hand). There is no `'unsafe-eval'`: the answer checker (`src/engine/latex/`) evaluates
its own syntax tree, and nothing in the bundle uses `eval` or `new Function`. Styles allow `'unsafe-inline'` (KaTeX and MathLive) and Google Fonts; fonts
come from this origin and `fonts.gstatic.com`; media and images from this origin (plus `CSP_MEDIA_ORIGINS`);
the only frame allowed is `www.youtube-nocookie.com`. If you add an inline script to `index.html`, it is
picked up automatically; inline scripts injected at runtime are blocked.

## API notes for client code

- JSON only. Every `POST`/`PUT`/`PATCH`/`DELETE` under `/api` **must** send
  `Content-Type: application/json`, including body-less calls such as logout (send `{}`).
  Anything else gets `415 { error: 'unsupported_media_type' }`. This is the CSRF defence for
  the cookie session: a cross-site form can't send that type. Requests the browser marks
  `Sec-Fetch-Site: cross-site` get `403`.
- Errors always look like `{ error: '<code>' }`: `invalid_username`, `weak_password` (also
  used for passwords over 200 characters), `username_taken`, `bad_credentials`, `rate_limited`,
  `unauthenticated` (401), `invalid_body`, `invalid_state`, `invalid_version`, `invalid_json`,
  `payload_too_large` (413), `conflict` (409, with `state` and `version`), `not_found`, `server_error`.
- `GET /api/progress` for a user with nothing saved returns `{ state: null, version: 0 }`. The first
  `PUT` uses `baseVersion: 0`.
- All `/api` responses send `Cache-Control: no-store`.

## Data

SQLite in WAL mode (`tangent.db`, plus `-wal` and `-shm` files while running). Keep `data/` out of
git. To back up a live database, use `sqlite3 tangent.db ".backup copy.db"` or copy the files while
the server is stopped. Expired sessions are purged at startup and every hour.

## Deploying

- Any host that runs Node 22.5+ with a persistent disk for `data/`, such as a small VPS, Fly.io
  or Render with a volume. Run `npm ci && npm run build && npm start` behind HTTPS, and set
  `TRUST_PROXY` to match your proxy.
- Rate limits are kept in memory, so run **one** instance (sessions and progress live in SQLite).
- **Videos:** don't serve production video from this process. Upload `media/` to a CDN or object
  store (Cloudflare R2 with a public bucket or custom domain works well, and R2 has no egress fees),
  then set each lesson's `video.src`, `poster` and `captions` in the course content to the full CDN
  URLs. `/media` keeps working for local development and as a fallback. Captions served from
  another origin need a CORS rule on the bucket (`GET` from your site's origin) and
  `crossorigin="anonymous"` on the `<video>`. Without both, `<track>` won't load.
