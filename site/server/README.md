# Tangent server

Express 5 + `node:sqlite`. Serves `/api/*` (accounts, progress sync, "Report a mistake", the anonymous usage
counts, and the admin dashboard's and the pipeline worker's APIs), `/media/*`
(lesson videos, posters and captions, with HTTP Range support for seeking) and, in
production, the built SPA from `dist/` with history-API fallback. With `SERVE_SPA=0` it is an
API-only host for a site hosted elsewhere (the live setup: see "Live deployment"). The admin dashboard is a page
of the site (`/admin`); `/admin` on this server redirects there when `ADMIN_SITE_URL` is set, and otherwise
(local dev) serves the separately built `dist-admin/` (see "The dashboard files").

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
| `MEDIA_DIR` | `site/media` | Served at `/media`. Lessons published from the admin dashboard go to `MEDIA_DIR/videos/<slug>-720p.mp4`, and a replaced lesson video to `MEDIA_DIR/videos/<mediaId>-720p.mp4` (see "Replacing a live lesson's video"). |
| `DIST_DIR` | `site/dist` | |
| `TRUST_PROXY` | off | Express `trust proxy`: `true`, a hop count (`1`), or `loopback` / CIDR list. Set it behind a proxy or CDN so rate limits see real client IPs. |
| `COOKIE_SECURE` | on in production | `0` lets you run the production build over plain HTTP on a LAN. Never turn it off on the public site. |
| `SIGNUP_LIMIT_PER_HOUR` | `300` | Sign-ups per IP per hour, each counted once it passes the checks (its name is free), before the password is hashed, so sign-ups sent at the same time count too (one that then loses the race for its name, `409`, still counts). A whole school signing up from one network shares one IP, which is why the default is high. |
| `SIGNUP_GLOBAL_LIMIT_PER_HOUR` | `1000` | Sign-ups per hour from everyone together, counted the same way: a ceiling on how fast throwaway accounts can grow the database. Signing in is never affected. |
| `REPORTS_LIMIT_PER_HOUR` | `20` | "Report a mistake" submissions accepted per IP per hour. |
| `REPORTS_GLOBAL_LIMIT_PER_HOUR` | `2000` | Reports accepted per hour from everyone together, a ceiling on table growth during a flood. |
| `ADMIN_TOKEN` | none (admin view off) | Turns on the read-only `GET /api/reports` view (see "Reports" below). Use a long random value (at least 16 characters, e.g. `openssl rand -base64 32`); shorter values are ignored with a warning. |
| `CSP_MEDIA_ORIGINS` | none | Space- or comma-separated origins added to the CSP's `media-src` and `img-src`, e.g. `https://media.example.com` when videos and posters come from a CDN. The API host lists the site and the media host. It serves no pages of its own now, so this only matters for a rollback to an older build: the dashboard it serves itself (`dist-admin/`, only without `ADMIN_SITE_URL`) adds both origins on its own (see "Security headers"). |
| `CORS_ORIGINS` | none (CORS off) | Space- or comma-separated origins (exact `https://host[:port]`, no paths) that may call `/api` cross-origin with the session cookie, e.g. `https://stayonthetangent.ca,https://preview.stayonthetangent.ca` on the API host. Also the only foreign origins the CSRF guard accepts writes from. Never `*`; applied to `/api/admin/*` too (the dashboard is a page of the site), never to `/api/worker/*`. See "Cross-origin requests". |
| `SERVE_SPA` | on | `0` (or `false`) makes this an API-only host: no `dist/` site (and no warning when it is missing), `X-Robots-Tag: noindex` on every response and a `robots.txt` that disallows everything. `/api` and `/media` work as usual. |
| `ADMIN_USERNAMES` | none (admin off) | Comma-separated usernames allowed into the admin dashboard and `/api/admin/*` (spaces trimmed, compared lower-cased). **Order matters:** each person first signs up with that username and a long password (16 or more characters) and signs in to check the account is theirs; only then is the name added here and the service restarted. An account made after its name was listed never gets admin rights (sign-up is open to everyone on the API host). Unset: every admin route is a 404. On the VM it lives in `/etc/tangent/tangent.env`. See "Who gets in". |
| `WORKER_TOKEN` | none (worker off) | Shared secret the pipeline worker sends as `Authorization: Bearer <token>`. At least 32 characters (e.g. `openssl rand -base64 48`); unset or shorter (with a warning) makes every `/api/worker/*` route a 404. Only in `/etc/tangent/tangent.env` and the laptop's `TANGENT_WORKER_TOKEN`. |
| `UPLOAD_DIR` | `site/data/uploads` | Raw recordings (`raw/<uuid><ext>`) and job outputs (`outputs/<jobId>/`). Created on the first upload. Relative paths resolve from `site/`. |
| `UPLOAD_MAX_BYTES` | `2147483648` (2 GiB) | Largest recording accepted. The largest clip so far is 1,431,471,070 bytes. |
| `UPLOAD_CHUNK_BYTES` | `33554432` (32 MiB) | Upload chunk size, at most 100 MiB (Caddy accepts request bodies up to 110 MB). |
| `MEDIA_PUBLIC_ORIGIN` | `https://media.stayonthetangent.ca` | Public origin of `MEDIA_DIR`: the worker's publish-video call answers `<origin>/videos/<slug>-720p.mp4` (`<mediaId>-720p.mp4` for a replacement). |
| `ADMIN_SITE_URL` | none | Where `/admin` (and everything under it) on this server redirects with a `302`, now that the dashboard is a page of the site: `https://stayonthetangent.ca/admin` on the API host. An absolute `http(s)` address; anything else is ignored with a warning. Its origin must be in `CORS_ORIGINS` (a warning says so otherwise). Unset (local dev): `/admin` serves `ADMIN_DIST_DIR`. |
| `ADMIN_DIST_DIR` | `site/dist-admin` | The separately built dashboard (`npm run build:admin`), served at `/admin` when the folder exists when the server starts and `ADMIN_SITE_URL` is unset. |
| `STATS_LIMIT_PER_HOUR` | `6000` | Usage-count requests (`POST /api/stats`) accepted per IP per hour. High because a whole class can sit behind one school IP. See "Usage counts". |
| `STATS_GLOBAL_LIMIT_PER_HOUR` | `60000` | Usage-count requests accepted per hour from everyone together. |
| `STATS_ALLOW_BOTS` | off | `1` also counts requests from headless browsers and scripts, for local end-to-end runs only. Ignored in production (`--prod` or `NODE_ENV=production`), with a startup warning. |

## Security headers

Every response gets `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN` and a
`Content-Security-Policy` (`csp.ts`): scripts from this origin only, plus a `sha256` hash of each inline
`<script>` found in the built `dist/index.html` (the theme script; recomputed when the file changes, so
nothing to update by hand). There is no `'unsafe-eval'`: the answer checker (`src/engine/latex/`) evaluates
its own syntax tree, and nothing in the bundle uses `eval` or `new Function`. Styles allow `'unsafe-inline'` (KaTeX and MathLive) and Google Fonts; fonts
come from this origin and `fonts.gstatic.com`; media and images from this origin (plus `CSP_MEDIA_ORIGINS`);
the only frame allowed is `www.youtube-nocookie.com`. If you add an inline script to `index.html`, it is
picked up automatically; inline scripts injected at runtime are blocked.

The dashboard build this server serves at `/admin` itself (`dist-admin/`, only without `ADMIN_SITE_URL`) sets
its own policy on every response from that router (`admin.ts` `adminDashboardStatic`): the hash of each inline
script in the built `dist-admin/admin.html` (the same theme script) in place of `index.html`'s, and the site
and the media host (`DASHBOARD_MEDIA_ORIGINS`) added to `media-src` and `img-src`, so its re-timing player can
play a lesson's live video. An inline script added to `admin.html` is picked up the same way. Every other
response keeps the policy above.

## Cross-origin requests

Off by default. The live learner site (GitHub Pages, `https://stayonthetangent.ca`) calls the API host
(`https://api.stayonthetangent.ca`), and so does the review copy at `https://preview.stayonthetangent.ca`
(`scripts/publish-preview.sh`), so the API host sets
`CORS_ORIGINS=https://stayonthetangent.ca,https://preview.stayonthetangent.ca` and each site is built with
`VITE_API_ORIGIN=https://api.stayonthetangent.ca` (`src/config.ts` `API_ORIGIN`; `src/lib/api.ts` then
prefixes every path and sends `credentials: 'include'`).

- For a request whose `Origin` is in `CORS_ORIGINS` (compared exactly), `/api` answers with
  `Access-Control-Allow-Origin: <that origin>`, `Access-Control-Allow-Credentials: true` and `Vary: Origin`,
  errors included, so the site can read `{ error }` bodies.
- Preflights (`OPTIONS` with `Access-Control-Request-Method`) from a listed origin get `204` with
  `Access-Control-Allow-Methods: GET, POST, PUT`, `Access-Control-Allow-Headers: Content-Type, Accept` and
  `Access-Control-Max-Age: 600`. Any other origin gets no CORS headers at all, so the browser blocks it.
- `/api/admin/*` is shared the same way: the admin dashboard is a page of the site (`/admin`), so it calls the
  admin API cross-origin with the cookie, preflights included (the JSON `POST`s and `PUT`s and the
  `application/octet-stream` chunk `PUT`). The admin gate still decides who gets in (see "Who gets in").
- `/api/worker/*` never gets CORS headers, whatever the origin.
- The session cookie doesn't change: host-only on the API host, `SameSite=Lax`, `Secure` in production. The
  site and the API host share the registrable domain, so their requests are same-site and the browser sends
  the cookie, also on the dashboard's plain `<video>` and `<img>` loads of a job's preview and poster.
- Writes are still checked by the CSRF guard (`createCsrfGuard` in `http.ts`): see the next section.
- **Security note:** the admin API now trusts requests from the site's origin, so anything that could run
  script on `https://stayonthetangent.ca` could act as a signed-in admin. The site must stay free of injectable
  HTML: it has no user-generated HTML today (lesson content is built from the repo, and nothing a learner or a
  report sends is ever rendered as HTML). Keep it that way, and add an origin to `CORS_ORIGINS` only when it
  meets the same bar.

## API notes for client code

- JSON only. Every `POST`/`PUT`/`PATCH`/`DELETE` under `/api` **must** send
  `Content-Type: application/json`, including body-less calls such as logout (send `{}`).
  Anything else gets `415 { error: 'unsupported_media_type' }`. This is the CSRF defence for
  the cookie session: a cross-site form can't send that type. (`createCsrfGuard({ allowBinary })` lets
  exactly two routes take `application/octet-stream` instead: `PUT /api/admin/uploads/:id/chunks/:n` and
  `PUT /api/worker/jobs/:id/outputs/:name`, which accept nothing else; see `isBinaryUploadRoute` in
  `uploads.ts`. `POST /api/stats` sits in front of the guard and runs its own checks: see "Usage counts".) Requests the browser marks
  `Sec-Fetch-Site: cross-site` get `403 { error: 'cross_site_request' }`, and so do writes whose `Origin`
  header is neither the server's own origin nor in `CORS_ORIGINS`. The server works out its own origin
  from the request (`X-Forwarded-Proto` / `X-Forwarded-Host` count only through a trusted proxy), so behind
  an HTTPS proxy `TRUST_PROXY` must be set, or same-origin writes from browsers are refused.
- Errors always look like `{ error: '<code>' }`: `invalid_username`, `weak_password` (also
  used for passwords over 200 characters), `username_taken`, `bad_credentials`, `rate_limited`,
  `unauthenticated` (401), `invalid_body`, `invalid_state`, `invalid_version`, `invalid_json`,
  `payload_too_large` (413), `conflict` (409, with `state` and `version`), `admin_account` (409), `not_found`,
  `server_error`, and for reports `invalid_kind`, `invalid_category`, `invalid_message`, `invalid_context`, `forbidden` (403).
- Errors no route answers itself (the JSON body parser, the static files under `/media` and `/assets`, Express)
  get their code from the status in the central error handler (`clientErrorCode` in `http.ts`):

  | Status | Code | When |
  |---|---|---|
  | 400 | `invalid_json` | the body is not JSON, or is JSON but not an object or array |
  | 400 | `invalid_body` | the body could not be read: cut short, not the length its `Content-Length` says, or compressed data (`Content-Encoding: gzip`, `deflate` or `br`) that does not decompress |
  | 403 | `forbidden` | a static file path that climbs out of its folder (`..`, also encoded) |
  | 404 | `not_found` | no such route or file |
  | 412 | `precondition_failed` | a static file request whose `If-Match` or `If-Unmodified-Since` does not match the file |
  | 413 | `payload_too_large` | the body is over the route's limit |
  | 415 | `unsupported_media_type` | a JSON body in a charset that is not UTF (say `charset=latin1`), or a `Content-Encoding` the server doesn't know |
  | 416 | `range_not_satisfiable` | a `Range` past the end of a file (with `Content-Range: bytes */<size>`) |
  | other 4xx | `bad_request` | anything else, such as an address that does not decode |
  | 500 | `server_error` | any error without a 4xx status (a crash, or any 5xx), logged; the answer never has any detail |

  Every route that reads JSON uses `jsonBody(limit)` from `http.ts`, never `express.json`, so its read errors
  are marked as `invalid_body` (`http.test.ts` checks this). The site's own client sends plain
  `application/json`, with no charset and no `Content-Encoding`.
- `POST /api/auth/signup { username, password }`: `201 { account }` with a session cookie. Errors:
  `400 invalid_username` / `weak_password`, `409 username_taken`, and `429 rate_limited` with `Retry-After`
  past `SIGNUP_LIMIT_PER_HOUR` for the IP or `SIGNUP_GLOBAL_LIMIT_PER_HOUR` overall. A sign-up counts once its
  name passes the taken check, before the password is hashed, so sign-ups sent at the same time can't pass
  either limit (one that then loses the race for the same name, `409`, still counts).
- `POST /api/auth/login { username, password }`: `200 { account }` with a session cookie, `400 invalid_body`
  (no `username` or `password` string), or `401 bad_credentials` (a wrong password, or no such name). 10 failed
  sign-ins per username per IP in 10 minutes, then `429 rate_limited` with `Retry-After` until that window ends,
  even with the right password; other usernames and other IPs are unaffected (there is no per-IP ceiling across
  usernames). Each try counts as a failure before the password is checked, so tries sent at the same time
  count too; a right password under the limit signs in and clears the count.
- `POST /api/auth/change-password { currentPassword, newPassword }` (signed in only; `/api/auth/password`
  with `{ current, next }` is an alias). `200 { ok: true, account }` with a fresh session cookie for this
  device; every other session of the account is signed out. Errors: `401 unauthenticated`,
  `400 invalid_body` / `weak_password`, `403 bad_credentials` (wrong current password; deliberately not
  401, so clients don't mistake it for an expired session), `401 too_many_tries`: tries are counted per
  *session* (not per account, so a session left signed in elsewhere, or a stolen cookie, can never lock
  the owner out of the one way to sign other sessions out); the 11th try in 10 minutes ends that session.
- `POST /api/auth/delete-account { password }` (signed in only): the owner deletes their own account.
  `200 { ok: true }` deletes the `users` row in one statement, and only while this session still exists:
  with foreign keys on, its sessions (every device), saved progress and `account_facts` row go with it, and
  the reports, uploads and lesson jobs it made stay with a NULL user. The session cookie is cleared exactly
  as logout clears it, and the username is free to sign up again. Nothing is logged. Errors:
  `401 unauthenticated` (also when the session was signed out while the password was checked),
  `400 invalid_body` (no `password` string), `409 admin_account` (the username, lower-cased, is on
  `ADMIN_USERNAMES`; checked before the password; take the name off the list and restart first, see "Who gets
  in"), `403 bad_credentials` (wrong password, as for change-password) and `429 rate_limited` with
  `Retry-After`: wrong passwords here count against the same per-session budget as change-password (10 in
  10 minutes across both routes), and once it is used up this route answers 429 without signing the session out.
- `GET /api/me` answers `{ account: { username, createdAt } }` (401 when signed out). For an account that passes
  the admin gate's rule exactly (see "Who gets in": listed, and made before its name was first listed) the
  account also carries `admin: true`, and so do the account objects from sign-in and change-password; for
  everyone else `admin` is left out. It says nothing about other accounts or the list. The site keeps it with
  the account and shows "Admin dashboard" in the account menu; the admin routes still check every request.
- `GET /api/progress` for a user with nothing saved returns `{ state: null, version: 0 }`. The first
  `PUT` uses `baseVersion: 0`. Only the fields the client reads are stored (`schemaVersion`, `deviceId`,
  `updatedAt`, `videos`, `attempts`, `sessions`, `skills`, `baseline`, and `firstVisit`: the earliest first
  visit on any of the learner's devices, where My progress's Days active calendar starts, kept only as a
  positive finite number); anything else in the state is dropped (a new client field must be added to
  `sanitizeProgressState` in `progress.ts`, or the first sync loses it), and a state with more than 4,000 attempts or 3,000 sessions, or with non-object records, is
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

**Every per-IP limit holds across 00:00 UTC.** An IP gets a new key when the salt changes, so each per-IP
limit (sign-ups, failed sign-ins, reports, usage counts, wrong `ADMIN_TOKEN` tries here and wrong worker
tokens) counts the hits under today's key and yesterday's together (`ipLockout` in `reports.ts`); new hits are
recorded under today's key only. A lockout that started before midnight therefore holds until its window
ends, and `Retry-After` says when enough of those hits expire to bring the IP back under its limit.

**Reading reports.** There is no public listing and no admin web UI. Set `ADMIN_TOKEN` and send it in
the `x-admin-token` header (never in the URL):

```sh
curl -s -H "x-admin-token: $ADMIN_TOKEN" "https://example.com/api/reports?limit=50"
# older pages: add &before=<nextBefore from the previous response>
```

The response is `{ reports: [{ id, createdAt, date, kind, category, message, context, userId }], nextBefore }`,
newest first (`limit` 1-200, default 50). Without `ADMIN_TOKEN` the route is a 404; a missing or wrong
header is a 403, and 10 wrong tokens from one IP in 10 minutes lock that IP out (429 with `Retry-After`, also
across 00:00 UTC: see above). On the server
itself you can also read the table directly: `sqlite3 data/tangent.db "SELECT * FROM reports ORDER BY id DESC LIMIT 50"`.

## Usage counts

The learner site sends anonymous usage counts (`src/lib/stats/`), and the admin dashboard's Analytics page shows
them with the account facts and the server's own tables. Every figure, where it comes from and how long it is
kept: [`docs/ANALYTICS.md`](../../docs/ANALYTICS.md). The wire format is the shared contract
`src/lib/stats/contract.ts`. Code: `stats.ts` (the route, the limits and the caps), `statsStore.ts` (the two
tables), `accountFacts.ts`, `adminAnalytics.ts`. Tests: `stats.test.ts`, `accountFacts.test.ts`,
`adminAnalytics.test.ts`, `hooks.test.ts`.

### `POST /api/stats`

```json
{ "v": 1, "e": [["page", "lesson", 0, 1], ["video.reach", "mcv4u.u2.power-rule", 50]] }
```

- Each tuple is `[metric, key, bucket, n?]` (`n` defaults to 1). At most 60 tuples and 8 KB a request. The site
  sends it with `fetch`, `credentials: 'omit'`, `keepalive` and `Content-Type: text/plain;charset=UTF-8`: a simple
  request, so there is no preflight and no cookie. `application/json` is accepted too.
- **No cookie is read.** The route is mounted after CORS and before the CSRF guard (which takes JSON only),
  `cookieParser` and the session, and answers every request itself, so it never sees or slides a session.
- **Checks, in this order:**
  1. POST only (`405`).
  2. Its own Origin check: `Sec-Fetch-Site: cross-site` gets `403 cross_site_request`, and so does a missing
     `Origin` or one that is neither the server's own nor in `CORS_ORIGINS`.
  3. `Sec-GPC: 1` or `DNT: 1`: `204`, and the body is never read.
  4. Bots: no user agent, or one that looks like a crawler, link preview, monitor, headless browser or script
     (curl, wget, python, node and the like), gets `204` and nothing is counted. The user agent is never kept.
  5. Rate limits, `429 rate_limited` with `Retry-After`: `STATS_LIMIT_PER_HOUR` (6,000) requests per IP per hour,
     keyed on the daily-rotating HMAC of the IP (as for reports), and `STATS_GLOBAL_LIMIT_PER_HOUR` (60,000) from
     everyone together.
  6. `415 unsupported_media_type` for any other type, `413 payload_too_large` over 8 KB, and `400 invalid_body`
     when the body is not a batch (not JSON, `v` not 1, or more than 60 tuples).
- Otherwise `204`. A single bad tuple (an unknown metric, a server-only one, a key of the wrong kind, a bucket out
  of range, a bad `n`) is dropped and counted as dropped; the rest still go in. So a `204` never proves that
  anything was counted.
- `beat` (sent every 120 s while a tab is visible, at most once in any 2 minutes per tab, a reload or another
  full page load in the same tab included; naming only the page kind) is never stored on disk: each
  beat is kept in memory with the time it arrived, to the millisecond, for about 16 minutes (at most
  100,000, the oldest let go first). "On the site now" counts the beats after now minus 120 s, so a
  tab is not counted twice at its next beat. One beat per request.
- Sign-ups, sign-ins and failed sign-ins are counted by the server itself (`auth.signup`, `auth.login`,
  `auth.login_fail`, with no username or IP); a browser that sends them has them dropped. The sign-up and sign-in
  limits key on the same daily-rotating HMAC as reports and counts, so no IP address is kept for them either, not
  even in memory.
- In the browser nothing is sent under Global Privacy Control, Do Not Track, the Settings switch ("Count this
  browser in Tangent's anonymous totals"), automation (`navigator.webdriver`, unless `tangent.stats.debug` is `1`
  in `localStorage`) or on `/admin`. A build with `VITE_STATS=0` sends nothing at all.

### What is stored, and the caps

- `stats_daily` (Eastern day, metric, key, bucket, n) and `stats_total` (metric, key, bucket, n, first and last
  day), on the server's one SQLite handle. Neither holds an IP address, name, username, id or email: a key is a
  lesson, unit, course, skill or mistake id, or one of the contract's short fixed lists (page kinds, devices,
  arrival classes).
- Counts are added up in memory and written in one transaction every 60 s, at once when 20,000 different counts
  are waiting, before an admin report is built, and at shutdown. A failed write is logged (the error only) and
  tried again at the next write.
- Storage is bounded even against well-formed ids that don't exist (the server can't tell which ids are
  published). Per Eastern day: at most 5,000 (metric, key, bucket) never stored before, and at most 20,000 new
  `stats_daily` rows. Ever: at most 200,000 `stats_total` rows (a full course needs about 45,000). Past a cap, new
  counts are dropped until the next day, and the server logs one warning a day for each cap, naming only the cap
  and the day. Counts that add to a row already there today still go in, and the server's own sign-in counts skip
  the caps.
- `stats_daily` rows older than 400 days are deleted every hour (and a minute after start). `stats_total` stays.

### Account facts

- `account_facts`: one row per account, keyed by user id only (no username), with a small JSON summary of its
  saved progress (about 1 to 5 KB): counts, furthest points, best score bands, mastery levels, mistake ids with how
  often, and the Eastern days with activity. No answers, notes or typed text. It is deleted with the account
  (`ON DELETE CASCADE`).
- It is built after a successful progress save, once the answer has gone out, from the already-cleaned state, at
  most once per account every 5 minutes; anything it throws is ignored, so it can never fail a save. A save it
  skips is caught up 5 minutes later.
- A backfill (a minute after start, then hourly) builds the facts that are missing or older than the saved
  progress: up to 500 accounts a pass, reading 20 ids at a time and rebuilding one account at a time, so only one
  parsed state is in memory. When accounts are still waiting after 500, another pass follows 5 minutes later.
- Account ids are checked and capped: only an id shaped like its kind (`ID_RE` in the contract) is kept, and each
  account keeps at most 400 lessons, 600 skills, 60 units, 10 courses and 200 mistakes, so an account saving
  made-up ids stays under about 260 KB. Facts stored by an older build are read back with the same limits.

### The admin analytics routes

Behind the admin gate (see "Who gets in"): 404 while `ADMIN_USERNAMES` is unset, 403 cross-site or for other
accounts, 401 signed out. Details in `docs/ANALYTICS.md` section 4.

| Route | Answer |
|---|---|
| `GET /api/admin/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD` | The `AnalyticsReport` (contract) for Eastern days `from` to `to`, inclusive. Default the last 30 days, at most 400; anything else is `400 invalid_range`. Cached 60 s per range, at most 8 ranges and 8 MB in all (`X-Report-Cache: hit` or `miss`); `&fresh=1` builds it again, at most once every 10 s. |
| `GET /api/admin/analytics/live` | `LiveReport`: beats in the last 2 minutes (at most one per tab), by page kind, a 15-minute strip, and `startedAt` (ms), when this server began counting beats: they live in memory, so the strip's minutes before it are zeros that only mean nothing was counted yet (the dashboard home shows a trend only from minutes after it). Never cached. |
| `GET /api/admin/analytics/series?metric=&key=&from=&to=` | One metric and key per day, `{ days, buckets }`. `400 invalid_metric` (also for every score and mastery metric, since a spread day by day would undo the hiding), `invalid_key` or `invalid_range`. |

- Building a report first writes the counts still in memory, so it is up to the minute. A failed build is
  `500 report_failed`.
- Accounts under a name on `ADMIN_USERNAMES` (made before or after the name was listed) are left out of every
  account figure.
- Score, level and mastery spreads are hidden on the server, before anything is sent: when any group in a spread
  has 1 to 4, the whole spread is hidden, for account holders and anonymous counts alike. An account spread comes
  back all `null`; an anonymous one (in the range's counts or the all-time counts) comes back as one row
  `[metric, key, -1, n]` in place of its bands. Activity counts stay exact. Nothing returns a username, a user id
  or anything a learner typed.
- The account figures hold at most 5,000 ids of each kind, read from the oldest accounts first. When any are left
  out, the server logs one warning with counts only (no ids).
- A report with more than 50,000 count rows logs one warning (the row count only): unexpected keys may be getting
  past the new-key cap.

### Smoke test

A `204` alone proves nothing (opted-out, bot and dropped requests get one too), and curl's own user agent is
taken for a bot. Send a browser user agent and a `beat`, which is never stored:

```sh
curl -s -o /dev/null -w '%{http_code}\n' https://api.stayonthetangent.ca/api/stats \
  -H 'Origin: https://stayonthetangent.ca' -H 'Content-Type: text/plain;charset=UTF-8' \
  -A 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' \
  --data '{"v":1,"e":[["beat","home",0]]}'
```

Then confirm it on the dashboard's Analytics page: "On the site now" goes up by one for about 2 minutes, and the
Site tab's "Counts received" (the ingest counters: requests, counts, dropped, rate-limited, opted out, refused,
since start and in the last hour) shows the request.

## Admin dashboard and worker

An admin uploads a recording on the dashboard, the laptop worker (`media/pipeline/worker.py`) turns it into
a lesson, an admin reviews and approves it, and the worker publishes it. The server only stores files, keeps
the job's state and checks every step; the pipeline itself runs on the laptop.

```
uploading → queued → processing → ready_for_review → approved → publishing → published
processing → failed, publishing → failed                      (the worker)
queued, ready_for_review or failed → rejected                  (an admin)
processing → queued, publishing → approved                     (the sweep: 30 minutes without a heartbeat)
uploading → failed                                             (left unfinished for 48 hours)
```

Code: `admin.ts` (dashboard API, who is an admin, and the `/admin` redirect or static files), `worker.ts` (worker API), `uploads.ts`
(paths, streaming, the Job JSON, housekeeping), tables `uploads`, `lesson_jobs` and `job_replacements` in `db.ts`.
Tests: `admin.test.ts`, `worker.test.ts`. Replacing the video of a live lesson uses the same routes, with the
changes in "Replacing a live lesson's video" below; the whole path is in
[`docs/REUPLOAD.md`](../../docs/REUPLOAD.md).

### Who gets in

- **Admin** (`/api/admin/*`, the dashboard page on the site, signed in with the site's own account): 404 for every
  route while `ADMIN_USERNAMES` is unset; 403 `cross_site_request` when `Sec-Fetch-Site` is present and is neither
  `same-origin` (the API host itself, as in local dev) nor `same-site` (the site: `stayonthetangent.ca`, `api.` and
  `media.` are one registrable domain), so `cross-site` and `none` (a typed address) are refused; 401
  `unauthenticated` without a session; 403 `forbidden` unless the account's username, lower-cased, is in the list
  **and the account was made before the name was first listed** (`AdminAccess.isAdmin`, which also sets
  `admin: true` on `GET /api/me`). Writes also pass the CSRF guard, so their `Origin` must be the API host's own or
  in `CORS_ORIGINS`: a same-site page that is not listed (say on `media.`) can neither write nor read the answers.
  Every admin can upload, edit, approve and reject, and an approved job ends up on the live site. The analytics
  routes (`/api/admin/analytics*`, see "Usage counts") sit behind the same gate.
- **Adding an admin, in this order:**
  1. The person signs up on the learner site (its account menu creates the account on the API host) with the
     username and a long password (16 or more characters; the sign-up form itself only asks for 6), then opens
     `https://stayonthetangent.ca/admin` signed in, to check the account is theirs (it answers "This account isn't
     an admin account" for now).
  2. The owner adds the name to `ADMIN_USERNAMES` in `/etc/tangent/tangent.env` and restarts the service
     (`sudo systemctl restart tangent`).
  Never list a name that has no account yet. Sign-up is open to everyone on the API host (learners sign up there),
  so anyone who guessed a listed name could take it first. To close that gap the server keeps, in the database
  (`admin_names`), the time each name was first listed, and an account made at or after that time gets 403
  `forbidden`, across restarts too.
- **Deleting an admin account:** an account whose name is on `ADMIN_USERNAMES` can't be deleted from the site
  (`409 admin_account` from `/api/auth/delete-account`), so nobody locks the dashboard by mistake or frees a listed
  name. Take the name off the list and restart first; the account can then be deleted like any other.
- **A name listed before its account existed:** once the person has signed up and
  confirms they made that account (they sign in to it themselves; nobody else needs their password), run
  `scripts/admin-relist.ts <name>` against the live database and restart. It forgets when the name was first
  listed, so the restart lists it afresh and the account, now older than the listing, gets in. It does nothing
  for a name with no account. The one-line command for the VM is in `ops/oracle-vm/README.md`. (Taking the name off
  the list, restarting, adding it back and restarting again does the same.) If the person did not make that
  account, someone else took the name: leave it off the list and pick another username.
- **At startup** the server warns, with counts and never names, about listed names that have no account and about
  listed names whose account was made after the name was listed.
- **Worker** (`/api/worker/*`, no cookies): `Authorization: Bearer <WORKER_TOKEN>`. 404 while the token is unset
  or under 32 characters; 403 `forbidden` for a missing or wrong token (sha256 of both compared with
  `timingSafeEqual`); 10 bad tokens from one IP in 10 minutes lock that IP out with 429 `rate_limited` (even
  with the right token) until the window ends, `Retry-After` saying when. The count takes today's and
  yesterday's key of the IP together, so the lockout holds across 00:00 UTC, when that key changes (see
  "Reports", Privacy). The token is never read from the URL. It never gets CORS headers,
  whatever the `Origin` (`cors.ts`).

The dashboard's first call asks whether the signed-in account gets in:

| Route | Body | Answer |
|---|---|---|
| `GET /api/admin/me` | | `{ username, admin: true }` for an account that passes the gate; otherwise the gate's answer above (404, 403 `cross_site_request`, 401 `unauthenticated` or 403 `forbidden`). It decides what `/admin` shows first. |

### Uploading (admin)

| Route | Body | Answer |
|---|---|---|
| `POST /api/admin/uploads` | `{ filename, size, unitId, slug, title, summary, replaces? }` | `201 { uploadId, jobId, chunkSize, chunks }` (plus `mediaId` for a replacement) |
| `PUT /api/admin/uploads/:id/chunks/:n` | `application/octet-stream`, the chunk's bytes | `{ ok, receivedCount, chunks }` |
| `GET /api/admin/uploads/:id` | | `{ received: number[], chunks, chunkSize, size, status }` (to resume after a reload) |
| `POST /api/admin/uploads/:id/complete` | `{}` | `{ ok, sha256 }`; the job is queued |
| `POST /api/admin/uploads/:id/cancel` | `{}` | `{ ok: true }`; the unfinished upload ends (`expired`), what was sent is deleted and the job is rejected (step `upload_cancelled`), which frees its upload slot and its slug |

- `filename` is display text only (folders and control characters dropped, 200 characters); its extension must be
  `.mov`, `.mp4` or `.m4v` (`invalid_extension`). On disk the file is `UPLOAD_DIR/raw/<random UUID><ext>`.
- `size`: an integer from 1 to `UPLOAD_MAX_BYTES` (`invalid_size`). `unitId` like `mcv4u.u3` (`invalid_unit`);
  `slug` lower-case words joined by single hyphens, at most 60 characters (`invalid_slug`); `title` 1 to 120
  characters; `summary` up to 500. The lesson id is `<unitId>.<slug>` and the published video is named after the slug.
- `507 insufficient_storage` when the disk (`statfs` on `UPLOAD_DIR`) would keep less than 1 GiB free after this
  upload and the unfinished parts of the others. `409 too_many_uploads` while 2 uploads are unfinished.
  `409 job_exists` while another unfinished job (anything but failed, rejected or published) has the same slug.
- Chunks: `n` is an integer in `[0, chunks)` (`invalid_chunk`); every chunk is exactly `chunkSize` bytes except
  the last (`invalid_chunk_size`; checked against `Content-Length` before reading, and again after); chunk 0 must
  have `ftyp` at bytes 4-8 (`invalid_file`; the worker's ffprobe then fails the job if there is no video
  stream). A chunk is written in place (`open(path, 'r+')`, write at `n * chunkSize`), so chunks may arrive in any
  order, in parallel, and again (a repeat overwrites; it stops counting as received until it has fully arrived
  again). `409 upload_closed` once the upload is complete or expired.
- Complete: `409 incomplete` until every chunk is in, `409 size_mismatch` if the file on disk isn't the declared
  size, `409 upload_busy` while a chunk is being written. The sha256 is computed by reading the file as a stream.
  Calling it again answers the same sha256.
- Cancel: only while the upload is unfinished. `409 upload_busy` while a chunk is being written or the upload is
  completing (the dashboard tries again), `409 upload_closed` once it is no longer `uploading` (complete, expired or
  removed), `404 not_found` for an unknown upload.
- Memory: request bodies are streamed to disk a few KiB at a time and never held whole (the VM has 1 GB), and the
  hash reads 1 MiB at a time.
- Time: a whole request (body included) may take up to 15 minutes to arrive (`REQUEST_TIMEOUT_MS` in `index.ts`;
  Node's own default is 5 minutes). That matches the dashboard's 15-minute chunk timeout and worker.py's 900 s, so
  a 32 MiB chunk or a 100 MiB output can come in over a slow uplink (Caddy streams the body through, so the timer
  runs for the whole upload). Headers must still arrive within Node's 60 s.
- A client that hangs up part way through a chunk (lid closed, connection lost) is normal, not an error: nothing is
  logged, the chunk stops counting as received and the dashboard sends it again. The same goes for the worker's
  output uploads (the temporary file is removed).

### Jobs (admin)

- `GET /api/admin/jobs`: `{ jobs: Job[] }`, newest first (the latest 100), without logs.
  `GET /api/admin/jobs/:id`: the Job plus `log` (its last 200 lines, each starting with an ISO time).
- `PUT /api/admin/jobs/:id/answers` `{ pairs }`: at most 50 board examples in the `check_answers.py --job`
  format `{ label, kind: 'derivative'|'equal'|'value', f, answer, var?, at?, order?, positive? }`, every string at
  most 300 characters, `var` a single letter (default `x`), `order` 1 to 5. Unknown keys are dropped
  (`invalid_answers`). SymPy parsing happens on the laptop, which refuses anything that isn't plain maths.
- `PUT /api/admin/jobs/:id/extras` `{ chapters: {t, title}[], callouts: {t, until, kind: 'correction'|'key-step', text}[] }`
  in final-video seconds, up to 50 of each, sorted by `t` when saved (`invalid_extras`). Callout text is one or two
  paragraphs (a blank line between them), at most 300 characters. A replacement job also takes `moments`,
  `posterT` and `title` callouts (below); a new lesson's job refuses them.
- Answers and extras can change while the job is uploading, queued, processing, ready_for_review or failed
  (`409 invalid_state` otherwise). Both answer `{ ok, job }`.
- `GET /api/admin/jobs/:id/preview | captions | poster`: the worker's `preview.mp4`, `captions.vtt` and
  `poster.jpg` with fixed types (`video/mp4`, `text/vtt; charset=utf-8`, `image/jpeg`) and Range support. From
  the site, a `<track>` is fetched in CORS mode, so the `<video>` holding it needs `crossorigin="use-credentials"`
  (the preview then loads in CORS mode too, which works); a plain `<video>` or `<img>` loads with the cookie as a
  same-site request.
- `POST /api/admin/jobs/:id/approve` `{ note? }` only from ready_for_review; `POST .../reject` `{ note? }` from
  queued (before the worker takes it: a wrong file), ready_for_review or failed. The note is at most 1,000
  characters. A reject also deletes the raw recording at once when the worker never took it (the upload is still
  `complete`: a queued job, or one that failed before its download); a recording the worker confirmed was
  already deleted then.

The **Job** JSON (dashboard and worker): `{ id, unitId, slug, title, summary, status, step, createdAt, updatedAt,
heartbeatAt, upload: { id, filename, ext, size, chunkSize, chunks, receivedCount, sha256 } | null, answers,
extras: { chapters, callouts, moments?, posterT? }, outputs: string[] (names present), report (parsed
outputs/report.json, or null), result (the worker's last result, or null), lessonId, note, replaces }`. `replaces`
is null for a new lesson (below for a replacement). It never holds usernames, tokens, cookies or file contents.

### Replacing a live lesson's video (admin and worker)

The admin uploads a new video for a lesson that is already live; the worker re-times everything on the site that
points into the video and writes an override file instead of a lesson file. The admin side, the worker's steps and
rolling back are in [`docs/REUPLOAD.md`](../../docs/REUPLOAD.md). What changes on the server:

- `POST /api/admin/uploads` with `replaces: { lessonId, mode: 'final'|'raw', captions: 'new'|'keep',
  poster: 'new'|'keep', base }` (`src/admin/replaceTypes.ts`, `ReplaceStart`). The usual fields stay the lesson's:
  `unitId` is the unit it sits in, `slug`, `title` and `summary` its current ones. This route reads bodies up to
  160 KB. The job's `lessonId` is `replaces.lessonId`, the request goes into `job_replacements`, and the server
  makes the media id `<slug>-<first 8 characters of the job id>`, so every new file has a name of its own.
  - `400 invalid_replaces`: malformed, a stored base over 128 KB, or more than 600 moments.
  - `409 stale_base`: `base.overrideJobId` is not the lesson's latest replacement that went live (null while it plays
    its own video). One went live when it was published (not as a dry run), or when it failed after its commit was
    pushed to GitHub main (`replacementWentLive` in `db.ts`).
  - `409 job_exists` as for a new lesson: one active job per slug, a new lesson's or a replacement's.
- `PUT /api/admin/jobs/:id/extras` for a replacement also takes `moments` (`[[lesson-file s, new s or null]]`,
  sorted, unique, at most 600; null means not in the new video), `posterT` (new-video seconds or null) and the
  callout kind `title`.
- `GET /api/admin/jobs/:id/retime`: the worker's `retime.json` (`application/json`), sent like the preview.
- `POST /api/admin/jobs/:id/approve`: `409 retime_incomplete` until every notes and Rewatch moment has a new time or
  is marked gone, locked chapters (the notes follow them) keep their count and titles, and every time fits the
  videos the way `make_video_override.py` checks them at publish (moment keys within the lesson file's video; new
  times, chapter starts and callout starts at most 1 s past the new video's end; `posterT`, when the job makes a
  new poster, not past it). The new video's length comes from the worker's processing result (`durationSec`).
- `POST /api/admin/jobs/:id/reject`: `409 already_live` for a replacement that failed after its push (it is on
  GitHub main and ships with the next site publish).
- The Job JSON's `replaces` is `{ lessonId, mode, captions, poster, base, mediaId }`. `GET /api/admin/jobs/:id` and
  the worker's claim carry `base`; the jobs list leaves it out (it can be 128 KB a job).
- Worker: the output `retime.json` (proposed new times, `media/pipeline/retime.py`), and publish-video names the
  file `<mediaId>-720p.mp4` instead of `<slug>-720p.mp4`.
- `scripts/replacement-rollback.ts <jobId>` (run on the API host after reverting a replacement's commit) moves its
  job to rejected, so the next replacement starts from the video that plays again.

### The worker

| Route | Body | Answer |
|---|---|---|
| `POST /api/worker/claim` | `{}` | `200 Job` or `204` when nothing waits |
| `GET /api/worker/jobs/:id/raw` | | the raw recording (`application/octet-stream`, Range works) |
| `POST /api/worker/jobs/:id/status` | `{ status?, step?, message?, sha256?, result? }` | `{ ok: true }` |
| `PUT /api/worker/jobs/:id/outputs/:name` | `application/octet-stream`, at most 100 MiB | `{ ok: true, size }` |
| `POST /api/worker/jobs/:id/publish-video` | `{}` | `{ ok: true, url }` |

- **Claim** takes the oldest (by creation) queued or approved job: queued becomes processing, approved becomes
  publishing, and its heartbeat starts. One worker, one job at a time.
- **Raw** only while the job is processing and its raw file is still on the server (404 after `downloaded`).
- **Status** only while processing or publishing (`409 invalid_state` otherwise, e.g. after the sweep below took
  the job back). Every call is a heartbeat; `message` (up to 4,000 characters) goes into the log line by line;
  `step` is a short word like `transcribe`. Allowed moves: processing to ready_for_review or failed, publishing to
  published or failed; the current status again is just a heartbeat (`409 invalid_transition` for anything
  else). `result` is a JSON object of at most 64 KB, kept as the job's result. `step: 'downloaded'` with a
  `sha256` equal to the upload's deletes the raw file from the server (a different sha256 keeps it and says so
  in the log).
- **Outputs** `preview.mp4`, `poster.jpg`, `captions.vtt`, `report.json`, `render.json` and (a replacement's)
  `retime.json` only (`invalid_name`), only
  while processing, so the preview an admin approved is the one that gets published. Each file is written to a
  temporary name and renamed into `UPLOAD_DIR/outputs/<jobId>/`. Send a `Content-Length`: a bigger one gets a
  413 at once, and a body sent without one is cut off (connection closed) as soon as it passes the limit.
- **Publish-video** only while publishing: copies `outputs/preview.mp4` to `MEDIA_DIR/videos/<slug>-720p.mp4`
  (temporary name, then rename) and answers `MEDIA_PUBLIC_ORIGIN/videos/<slug>-720p.mp4`. A replacement's file is
  `<mediaId>-720p.mp4` instead, a name no other job has, so the lesson's current video stays for a rollback. If that file exists and
  another job (or a person) put it there, it is replaced only by the very same bytes; otherwise
  `409 video_exists` (move or delete the old file on the VM first). A job may rewrite a file it published itself.
  `409 missing_output` without a preview. Published videos are never cleaned up by the server; rolling back a
  dashboard lesson deletes its file by hand (`docs/LESSON_BUILD.md` section 7, "Rolling back a dashboard lesson").

### Housekeeping (in `index.ts`)

- Every 5 minutes (and at startup) a sweep moves jobs whose heartbeat is older than 30 minutes back: processing
  to queued, publishing to approved. The worker's next status call for that run gets `409 invalid_state`, and
  a later claim starts the job again.
- Every hour, next to the session purge: uploads with no new chunk for 48 hours are deleted (the job fails);
  raw files the worker confirmed are deleted if still there; the outputs (and any raw file left) of jobs
  published or rejected more than 30 days ago are deleted. (A reject deletes a raw file the worker never took
  straight away, see the reject route.) Then the analytics housekeeping: daily counts older than 400 days are
  deleted and the account-facts backfill runs. The first analytics housekeeping runs a minute after start.
- The timers are `unref()`ed and cleared by `shutdown()`, which also writes the counts still in memory before the
  database closes.
- The server's own log names job ids and events only: never usernames, tokens, cookies or file contents. Startup
  warnings (`logWarn`, by default `console.warn`) give counts only. The same goes for the usage counts: request
  bodies to `POST /api/stats`, the counts themselves and the reports are never logged. A cap warning names only the
  cap and the day, the report-size warning only a row count, and a failed write only the error.

### The dashboard files

The dashboard (`src/admin/`) is a page of the site at `https://stayonthetangent.ca/admin`, built with the rest of
the site (`scripts/deploy-pages.mjs`), so it can't drift from the course it shows. It uses the site's sign-in, and
calls `/api/admin/*` on the API host cross-origin with the cookie (see "Cross-origin requests").

On the API host, `ADMIN_SITE_URL=https://stayonthetangent.ca/admin` (in `ops/oracle-vm/tangent.service`) makes
`/admin` and every path under it a `302` to that page (`Cache-Control: no-store`, `X-Robots-Tag: noindex`), so old
bookmarks land on the site; the browser keeps a bookmark's `#/jobs/...` part across the redirect. `/api/admin/*`
is not affected.

Without `ADMIN_SITE_URL` (local dev), `npm run build:admin` builds `dist-admin/` (`vite.admin.config.ts`, base
`/admin/`), and when `ADMIN_DIST_DIR` exists at startup the server serves it at `/admin` (`admin.html` for
`/admin/` and for any path under it without a file extension, hashed `/admin/assets/*` cached for a year), with
`X-Robots-Tag: noindex` and its own CSP (see "Security headers"), before the 404 handler. That copy calls `/api/admin/*` on its own origin.

A production server that is the whole site (`npm start` with `SERVE_SPA` on) does neither: `/admin` goes to the
SPA fallback like any other page, `ADMIN_SITE_URL` is ignored with a warning and `dist-admin/` is not served.

## Data

SQLite in WAL mode (`tangent.db`, plus `-wal` and `-shm` files while running). Keep `data/` out of
git. To back up a live database, run `scripts/backup-db.ts` (`VACUUM INTO`, safe while the server runs),
or copy the files while the server is stopped. Expired sessions are purged at startup and every hour.
The usage counts (`stats_daily`, `stats_total`) and the account facts (`account_facts`) live in the same database
and are backed up with it; see "Usage counts". A deleted account (`POST /api/auth/delete-account`) is gone from
the live database at once and from the nightly backups once they roll over (the VM keeps 14).
Uploads and job outputs live in `UPLOAD_DIR` (default `data/uploads/`), which the backup doesn't copy: the
worker keeps its own copy of each recording, and outputs can be made again.

## Deploying

- Any host that runs Node 22.5+ with a persistent disk for `data/`. The live one is a small VPS (see
  "Live deployment"). Run `npm ci && npm start` behind HTTPS, and set `TRUST_PROXY` to match your proxy.
- Rate limits are kept in memory, so run **one** instance (sessions and progress live in SQLite).
- **Videos:** no live lesson plays from this process's `/media` (in local development it serves `site/media`; on
  the VM it serves `MEDIA_DIR`, the media host's folder, but no lesson uses that address).
  The live videos sit in two places (the whole setup is in [`docs/HANDOFF.md`](../../docs/HANDOFF.md), 7.5):
  - **GitHub Pages:** the 720p videos of the first 14 lessons (published by Nov 15), at
    `/media/videos/<id>-720p.mp4` on the site. `scripts/deploy-pages.mjs` copies only the 720p files the
    committed lessons point at (from `deploy/web-videos/`), and refuses a site over 990,000,000 bytes, so no new
    video goes there.
  - **The VM's media host:** every new or replaced video, at `https://media.stayonthetangent.ca/videos/<id>-720p.mp4`
    (Caddy's `file_server` over `MEDIA_DIR`, `/var/lib/tangent/media`; Range requests work). A dashboard
    lesson's video is copied there by publish-video (`<slug>-720p.mp4`, a replacement's `<mediaId>-720p.mp4`, see
    "The worker"); a lesson built by hand is copied there before it is published
    ([`docs/LESSON_BUILD.md`](../../docs/LESSON_BUILD.md) section 2, step 6). A replaced Pages lesson's old 720p
    file is left out of the next Pages build.

  Posters and captions stay on Pages, the site's own origin, so a lesson's `<track>` needs no CORS rule.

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
  `https` for the Origin check), `CORS_ORIGINS=https://stayonthetangent.ca,https://preview.stayonthetangent.ca`
  (the site, and the review copy that `scripts/publish-preview.sh` builds against this API),
  `CSP_MEDIA_ORIGINS=https://stayonthetangent.ca,https://media.stayonthetangent.ca` (comma-separated: systemd splits
  an unquoted value on spaces), `SERVE_SPA=0`, `ADMIN_SITE_URL=https://stayonthetangent.ca/admin` (the old
  dashboard address redirects to the site). The usage-count limits keep their defaults.
- **Secrets** (`ADMIN_USERNAMES`, `WORKER_TOKEN`) only in `/etc/tangent/tangent.env` on the VM (root-owned,
  mode 600), written by the owner: never in the unit, the repo or a chat.
- **Deploy:** `bash site/ops/oracle-vm/deploy.sh [<commit>]` from the repo root ships a committed `site/`, runs
  `npm ci` there, restarts and checks `/api/health`. An earlier commit is a rollback.
- **Health:** `node scripts/deploy-pages.mjs --push` (and so `publish-committed.sh`) checks `GET /api/health`
  before building, and refuses to publish while the API host is down. The site is built with `VITE_API_ORIGIN`
  from `PAGES_API_ORIGIN` (default `https://api.stayonthetangent.ca`); `PAGES_API_ORIGIN=` (empty) builds the old
  account-less site, with no health check.

Keep the Cloudflare records for `api` and `media` DNS-only (grey cloud) so Caddy gets and serves the
certificates; if they are ever proxied through Cloudflare, `TRUST_PROXY` must also trust Cloudflare's addresses.
