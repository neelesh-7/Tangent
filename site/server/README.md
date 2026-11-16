# Tangent server

Express 5 + `node:sqlite`. Serves `/api/*` (accounts, progress sync and "Report a mistake"), `/media/*`
(lesson videos, posters and captions, with HTTP Range support for seeking) and, in
production, the built SPA from `dist/` with history-API fallback. With `SERVE_SPA=0` it is an
API-only host for a site hosted elsewhere (the live setup: see "Live deployment").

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

In `npm run dev` and `vite preview` the browser sends the Vite origin (`http://localhost:5173`) as the `Origin`
of every write, and the CSRF guard compares it with the Host the request arrived with. So the `/api` proxy in
`vite.config.ts` must keep the browser's Host: the object form with `changeOrigin: false`, never the string
shorthand (which turns `changeOrigin` on, so every sign-up, sign-in, progress save and report gets a 403).
`server/devproxy.test.ts` checks the config and runs those writes through a real Vite proxy.

## Environment

| Variable | Default | Notes |
|---|---|---|
| `API_PORT` | `8787` | The API's port. Vite reads it too, so its `/api` and `/media` proxy follows. |
| `PORT` | none | Production only (`--prod` or `NODE_ENV=production`), and only when `API_PORT` is not set: hosting platforms set `PORT` for the public port. Dev ignores `PORT` (Vite owns the front end on 5173), so the dev API stays on `API_PORT`, default 8787. |
| `HOST` | all interfaces | e.g. `127.0.0.1` when behind a local reverse proxy. |
| `NODE_ENV=production` or `--prod` | dev | Production serves `dist/` and turns on Secure cookies. |
| `DB_PATH` | `site/data/tangent.db` | The directory is created if needed. Relative paths resolve from `site/`. |
| `MEDIA_DIR` | `site/media` | |
| `DIST_DIR` | `site/dist` | |
| `TRUST_PROXY` | off | Express `trust proxy`: `true`, a hop count (`1`), or `loopback` / CIDR list. Set it behind a proxy or CDN so rate limits see real client IPs. |
| `COOKIE_SECURE` | on in production | `0` lets you run the production build over plain HTTP on a LAN. Never turn it off on the public site. |
| `SIGNUP_LIMIT_PER_HOUR` | `300` | Successful sign-ups per IP per hour. A whole school signing up from one network shares one IP, which is why the default is high. |
| `SIGNUP_GLOBAL_LIMIT_PER_HOUR` | `1000` | Successful sign-ups per hour from everyone together: a ceiling on how fast throwaway accounts can grow the database. Signing in is never affected. |
| `REPORTS_LIMIT_PER_HOUR` | `20` | "Report a mistake" submissions accepted per IP per hour. |
| `REPORTS_GLOBAL_LIMIT_PER_HOUR` | `2000` | Reports accepted per hour from everyone together, a ceiling on table growth during a flood. |
| `ADMIN_TOKEN` | none (admin view off) | Turns on the read-only `GET /api/reports` view (see "Reports" below). Use a long random value (at least 16 characters, e.g. `openssl rand -base64 32`); shorter values are ignored with a warning. |
| `CSP_MEDIA_ORIGINS` | none | Space-separated origins added to the CSP's `media-src` and `img-src`, e.g. `https://media.example.com` when videos and posters come from a CDN. |
| `CORS_ORIGINS` | none (CORS off) | Space- or comma-separated origins (exact `https://host[:port]`, no paths) that may call `/api` cross-origin with the session cookie, e.g. `https://stayonthetangent.ca` on the API host. Also the only foreign origins the CSRF guard accepts writes from. Never `*`; never applied to `/api/admin/*` or `/api/worker/*`. See "Cross-origin requests". |
| `SERVE_SPA` | on | `0` (or `false`) makes this an API-only host: no `dist/` site (and no warning when it is missing), `X-Robots-Tag: noindex` on every response and a `robots.txt` that disallows everything. `/api` and `/media` work as usual. |

## Security headers

Every response gets `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN` and a
`Content-Security-Policy` (`csp.ts`): scripts from this origin only, plus a `sha256` hash of each inline
`<script>` found in the built `dist/index.html` (the theme script; recomputed when the file changes, so
nothing to update by hand). There is no `'unsafe-eval'`: the answer checker (`src/engine/latex/`) evaluates
its own syntax tree, and nothing in the bundle uses `eval` or `new Function`. Styles allow `'unsafe-inline'` (KaTeX and MathLive) and Google Fonts; fonts
come from this origin and `fonts.gstatic.com`; media and images from this origin (plus `CSP_MEDIA_ORIGINS`);
the only frame allowed is `www.youtube-nocookie.com`. If you add an inline script to `index.html`, it is
picked up automatically; inline scripts injected at runtime are blocked.

## Cross-origin requests

Off by default. The live learner site (GitHub Pages, `https://stayonthetangent.ca`) calls the API host
(`https://api.stayonthetangent.ca`), so the API host sets `CORS_ORIGINS=https://stayonthetangent.ca` and
the site is built with `VITE_API_ORIGIN=https://api.stayonthetangent.ca` (`src/config.ts` `API_ORIGIN`;
`src/lib/api.ts` then prefixes every path and sends `credentials: 'include'`).

- For a request whose `Origin` is in `CORS_ORIGINS` (compared exactly), `/api` answers with
  `Access-Control-Allow-Origin: <that origin>`, `Access-Control-Allow-Credentials: true` and `Vary: Origin`,
  errors included, so the site can read `{ error }` bodies.
- Preflights (`OPTIONS` with `Access-Control-Request-Method`) from a listed origin get `204` with
  `Access-Control-Allow-Methods: GET, POST, PUT`, `Access-Control-Allow-Headers: Content-Type, Accept` and
  `Access-Control-Max-Age: 600`. Any other origin gets no CORS headers at all, so the browser blocks it.
- `/api/admin/*` and `/api/worker/*` never get CORS headers, whatever the origin.
- The session cookie doesn't change: host-only on the API host, `SameSite=Lax`, `Secure` in production. The
  site and the API host share the registrable domain, so their requests are same-site and the browser sends
  the cookie.
- Writes are still checked by the CSRF guard (`createCsrfGuard` in `http.ts`): see the next section.

## API notes for client code

- JSON only. Every `POST`/`PUT`/`PATCH`/`DELETE` under `/api` **must** send
  `Content-Type: application/json`, including body-less calls such as logout (send `{}`).
  Anything else gets `415 { error: 'unsupported_media_type' }`. This is the CSRF defence for
  the cookie session: a cross-site form can't send that type. (`createCsrfGuard({ allowBinary })` can let
  named upload routes take `application/octet-stream`; no route does yet.) Requests the browser marks
  `Sec-Fetch-Site: cross-site` get `403 { error: 'cross_site_request' }`, and so do writes whose `Origin`
  header is neither the server's own origin nor in `CORS_ORIGINS`. The server works out its own origin
  from the request (`X-Forwarded-Proto` / `X-Forwarded-Host` count only through a trusted proxy), so behind
  an HTTPS proxy `TRUST_PROXY` must be set, or same-origin writes from browsers are refused.
- Errors always look like `{ error: '<code>' }`: `invalid_username`, `weak_password` (also
  used for passwords over 200 characters), `username_taken`, `bad_credentials`, `rate_limited`,
  `unauthenticated` (401), `invalid_body`, `invalid_state`, `invalid_version`, `invalid_json`,
  `payload_too_large` (413), `conflict` (409, with `state` and `version`), `not_found`, `server_error`,
  and for reports `invalid_kind`, `invalid_category`, `invalid_message`, `invalid_context`, `forbidden` (403).
- `POST /api/auth/change-password { currentPassword, newPassword }` (signed in only; `/api/auth/password`
  with `{ current, next }` is an alias). `200 { ok: true, account }` with a fresh session cookie for this
  device; every other session of the account is signed out. Errors: `401 unauthenticated`,
  `400 invalid_body` / `weak_password`, `403 bad_credentials` (wrong current password; deliberately not
  401, so clients don't mistake it for an expired session), `401 too_many_tries`: tries are counted per
  *session* (not per account, so a session left signed in elsewhere, or a stolen cookie, can never lock
  the owner out of the one way to sign other sessions out); the 11th try in 10 minutes ends that session.
- `GET /api/progress` for a user with nothing saved returns `{ state: null, version: 0 }`. The first
  `PUT` uses `baseVersion: 0`. Only the fields the client reads are stored (`schemaVersion`, `deviceId`,
  `updatedAt`, `videos`, `attempts`, `sessions`, `skills`, `baseline`); anything else in the state is
  dropped, and a state with more than 4,000 attempts or 3,000 sessions, or with non-object records, is
  `400 invalid_state`. The client validates the contents itself.
- All `/api` responses send `Cache-Control: no-store`.

## Reports ("Report a mistake")

`POST /api/reports` needs no account.

```json
{
  "kind": "problem",
  "category": "wrong-answer",
  "message": "Step 3 should be -12x^{-3}.",
  "context": { "lessonId": "mcv4u.u2.power-rule", "skillId": "mcv4u.power-rule.negative-exponents", "seed": 48213, "difficulty": 2, "path": "/practice/power-rule" }
}
```

- `kind`: `problem` | `lesson` | `site`. `category`: `wrong-answer` | `unclear` | `typo` | `video` | `other`.
- `message` is optional, at most 1,000 characters (trimmed; control, zero-width and bidi characters
  removed, so the admin output can't be made to show something other than what was sent).
- `context` is optional. `lessonId` and `skillId` are internal ids (they never appear in a page address);
  `path` is the page's address, which uses slugs. Only the five keys above are kept, and a malformed value is dropped rather than
  failing the report. `path` must be a same-site path (a `#fragment` is cut off) with no raw
  whitespace, control, zero-width or bidi characters (a browser sends addresses percent-encoded).
- Anything else in the body (an `email`, a `name`, ...) is ignored and never stored. There is no
  contact field.
- Answers `201 { ok: true }`. Body limit 8 KB (413 above). `429 rate_limited` with `Retry-After` after
  20 reports per IP per hour (`REPORTS_LIMIT_PER_HOUR`).

**Privacy.** Rows go into the `reports` table: `id, created_at, kind, category, message, context_json,
user_id`. `user_id` is NULL unless the reporter was signed in and the dialog told them the report is
linked to their account (the client sends the cookie only then). No IP address is kept for reports,
in the database or in the limiter's memory: the rate limiter keys on an HMAC-SHA256 of the IP under a random salt that
lives only in memory and is replaced at every UTC midnight (yesterday's salt is kept one more day so a
limit window can span midnight, then discarded). Restarting the server also discards it.

**Reading reports.** There is no public listing and no admin web UI. Set `ADMIN_TOKEN` and send it in
the `x-admin-token` header (never in the URL):

```sh
curl -s -H "x-admin-token: $ADMIN_TOKEN" "https://example.com/api/reports?limit=50"
# older pages: add &before=<nextBefore from the previous response>
```

The response is `{ reports: [{ id, createdAt, date, kind, category, message, context, userId }], nextBefore }`,
newest first (`limit` 1-200, default 50). Without `ADMIN_TOKEN` the route is a 404; a missing or wrong
header is a 403, and 10 wrong tokens from one IP in 10 minutes lock that IP out (429). On the server
itself you can also read the table directly: `sqlite3 data/tangent.db "SELECT * FROM reports ORDER BY id DESC LIMIT 50"`.

## Data

SQLite in WAL mode (`tangent.db`, plus `-wal` and `-shm` files while running). Keep `data/` out of
git. To back up a live database, run `scripts/backup-db.ts` (`VACUUM INTO`, safe while the server runs),
or copy the files while the server is stopped. Expired sessions are purged at startup and every hour.

## Deploying

- Any host that runs Node 22.5+ with a persistent disk for `data/`. The live one is a small VPS (see
  "Live deployment"). Run `npm ci && npm start` behind HTTPS, and set `TRUST_PROXY` to match your proxy.
- Rate limits are kept in memory, so run **one** instance (sessions and progress live in SQLite).
- **Videos:** don't serve production video from this process. Upload `media/` to a CDN or object
  store (Cloudflare R2 with a public bucket or custom domain works well, and R2 has no egress fees),
  then set each lesson's `video.src`, `poster` and `captions` in the course content to the full CDN
  URLs. `/media` keeps working for local development and as a fallback. Captions served from
  another origin need a CORS rule on the bucket (`GET` from your site's origin) and
  `crossorigin="anonymous"` on the `<video>`. Without both, `<track>` won't load.

## Live deployment

The learner site stays a static GitHub Pages build at `https://stayonthetangent.ca`
(`scripts/deploy-pages.mjs`). This server runs on its own as the API host, **`https://api.stayonthetangent.ca`
on a free Oracle Cloud VM** behind Caddy. The kit, with the day-to-day commands, is in
[`../ops/oracle-vm/`](../ops/oracle-vm/README.md):

- **One instance:** one VM (`tangent.service`, systemd). Never run a second copy: rate limits are kept in memory.
- **Data:** `/var/lib/tangent` holds the database (`DB_PATH=/var/lib/tangent/tangent.db`), uploads and the new
  lesson videos (`/var/lib/tangent/media`, served by Caddy as `https://media.stayonthetangent.ca`). The live
  database started empty; the local `site/data/tangent.db` is never copied up. A systemd timer backs it up nightly
  (`scripts/backup-db.ts`, keeps 14) and `ops/oracle-vm/pull-backup.sh` copies the newest backup to the laptop.
- **Env (in `ops/oracle-vm/tangent.service`, nothing secret):** `NODE_ENV=production`, `HOST=127.0.0.1`,
  `API_PORT=8787`, `TRUST_PROXY=loopback` (Caddy on the same machine: real client IPs for the rate limits, and
  `https` for the Origin check), `CORS_ORIGINS=https://stayonthetangent.ca`, `SERVE_SPA=0`.
- **Secrets** (`ADMIN_USERNAMES`, `WORKER_TOKEN`) only in `/etc/tangent/tangent.env` on the VM (root-owned,
  mode 600), written by the owner: never in the unit, the repo or a chat.
- **Deploy:** `bash site/ops/oracle-vm/deploy.sh [<commit>]` from the repo root ships a committed `site/`, runs
  `npm ci` there, restarts and checks `/api/health`. An earlier commit is a rollback.
- **Health:** `node scripts/deploy-pages.mjs --push` (and so `publish-committed.sh`) checks `GET /api/health`
  before building, and refuses to publish while the API host is down. The site is built with `VITE_API_ORIGIN`
  from `PAGES_API_ORIGIN` (default `https://api.stayonthetangent.ca`); `PAGES_API_ORIGIN=` (empty) builds the old
  account-less site, with no health check.
- **Until the API host is live,** publish from the repo root with `PAGES_API_ORIGIN= bash site/scripts/publish-committed.sh`.
  Drop the prefix once `curl -i -H "Origin: https://stayonthetangent.ca" https://api.stayonthetangent.ca/api/health`
  answers `{"ok":true}` with `Access-Control-Allow-Origin: https://stayonthetangent.ca`.

Keep the Cloudflare records for `api` and `media` DNS-only (grey cloud) so Caddy gets and serves the
certificates; if they are ever proxied through Cloudflare, `TRUST_PROXY` must also trust Cloudflare's addresses.
