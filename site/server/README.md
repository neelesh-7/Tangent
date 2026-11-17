# Tangent server

Express 5 + `node:sqlite`. Serves `/api/*` (accounts, progress sync, "Report a mistake", and the admin
dashboard's and the pipeline worker's APIs), the built admin dashboard at `/admin`, `/media/*`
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
| `MEDIA_DIR` | `site/media` | Served at `/media`. Lessons published from the admin dashboard go to `MEDIA_DIR/videos/<slug>-720p.mp4`. |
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
| `ADMIN_USERNAMES` | none (admin off) | Comma-separated usernames allowed into the admin dashboard and `/api/admin/*` (spaces trimmed, compared lower-cased). **Order matters:** each person first signs up with that username and a long password (16 or more characters) and signs in to check the account is theirs; only then is the name added here and the service restarted. An account made after its name was listed never gets admin rights (sign-up is open to everyone on the API host). Unset: every admin route is a 404. On the VM it lives in `/etc/tangent/tangent.env`. See "Who gets in". |
| `WORKER_TOKEN` | none (worker off) | Shared secret the pipeline worker sends as `Authorization: Bearer <token>`. At least 32 characters (e.g. `openssl rand -base64 48`); unset or shorter (with a warning) makes every `/api/worker/*` route a 404. Only in `/etc/tangent/tangent.env` and the laptop's `TANGENT_WORKER_TOKEN`. |
| `UPLOAD_DIR` | `site/data/uploads` | Raw recordings (`raw/<uuid><ext>`) and job outputs (`outputs/<jobId>/`). Created on the first upload. Relative paths resolve from `site/`. |
| `UPLOAD_MAX_BYTES` | `2147483648` (2 GiB) | Largest recording accepted. The largest clip so far is 1,431,471,070 bytes. |
| `UPLOAD_CHUNK_BYTES` | `33554432` (32 MiB) | Upload chunk size, at most 100 MiB (Caddy accepts request bodies up to 110 MB). |
| `MEDIA_PUBLIC_ORIGIN` | `https://media.stayonthetangent.ca` | Public origin of `MEDIA_DIR`: the worker's publish-video call answers `<origin>/videos/<slug>-720p.mp4`. |
| `ADMIN_DIST_DIR` | `site/dist-admin` | The built dashboard (`npm run build:admin`), served at `/admin` when the folder exists when the server starts. |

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
  the cookie session: a cross-site form can't send that type. (`createCsrfGuard({ allowBinary })` lets
  exactly two routes take `application/octet-stream` instead: `PUT /api/admin/uploads/:id/chunks/:n` and
  `PUT /api/worker/jobs/:id/outputs/:name`, which accept nothing else; see `isBinaryUploadRoute` in
  `uploads.ts`.) Requests the browser marks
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

## Admin dashboard and worker

The teacher uploads a recording on the dashboard, the laptop worker (`media/pipeline/worker.py`) turns it into
a lesson, an admin reviews and approves it, and the worker publishes it. The server only stores files, keeps
the job's state and checks every step; the pipeline itself runs on the laptop.

```
uploading → queued → processing → ready_for_review → approved → publishing → published
processing → failed, publishing → failed                      (the worker)
queued, ready_for_review or failed → rejected                  (an admin)
processing → queued, publishing → approved                     (the sweep: 30 minutes without a heartbeat)
uploading → failed                                             (left unfinished for 48 hours)
```

Code: `admin.ts` (dashboard API and the `/admin` static files), `worker.ts` (worker API), `uploads.ts`
(paths, streaming, the Job JSON, housekeeping), tables `uploads` and `lesson_jobs` in `db.ts`. Tests:
`admin.test.ts`, `worker.test.ts`.

### Who gets in

- **Admin** (`/api/admin/*`, a browser on the API host itself): 404 for every route while `ADMIN_USERNAMES` is
  unset; 403 `cross_site_request` when `Sec-Fetch-Site` is present and not `same-origin`; 401 `unauthenticated`
  without a session; 403 `forbidden` unless the account's username, lower-cased, is in the list **and the account
  was made before the name was first listed**. Every admin can upload, edit, approve and reject, and an approved
  job ends up on the live site.
- **Adding an admin, in this order:**
  1. The person signs up on the learner site (its account menu creates the account on the API host) with the
     username and a long password (16 or more characters; the sign-up form itself only asks for 6), then signs in
     at `https://api.stayonthetangent.ca/admin/` to check the account is theirs (it answers "Not an admin
     account" for now).
  2. The owner adds the name to `ADMIN_USERNAMES` in `/etc/tangent/tangent.env` and restarts the service
     (`sudo systemctl restart tangent`).
  Never list a name that has no account yet. Sign-up is open to everyone on the API host (learners sign up there)
  and usernames can't be deleted, so anyone who guessed a listed name could take it first. To close that gap the
  server keeps, in the database (`admin_names`), the time each name was first listed, and an account made at or
  after that time gets 403 `forbidden`, across restarts too.
- **A name listed before its account existed** (on the live VM: `teacher-admin`): once the person has signed up and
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
  with the right token) until the window ends. The token is never read from the URL.
- Neither ever gets CORS headers, whatever the `Origin` (`cors.ts`).

### Uploading (admin)

| Route | Body | Answer |
|---|---|---|
| `POST /api/admin/uploads` | `{ filename, size, unitId, slug, title, summary }` | `201 { uploadId, jobId, chunkSize, chunks }` |
| `PUT /api/admin/uploads/:id/chunks/:n` | `application/octet-stream`, the chunk's bytes | `{ ok, receivedCount, chunks }` |
| `GET /api/admin/uploads/:id` | | `{ received: number[], chunks, chunkSize, size, status }` (to resume after a reload) |
| `POST /api/admin/uploads/:id/complete` | `{}` | `{ ok, sha256 }`; the job is queued |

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
  in final-video seconds, up to 50 of each, sorted by `t` when saved (`invalid_extras`).
- Answers and extras can change while the job is uploading, queued, processing, ready_for_review or failed
  (`409 invalid_state` otherwise). Both answer `{ ok, job }`.
- `GET /api/admin/jobs/:id/preview | captions | poster`: the worker's `preview.mp4`, `captions.vtt` and
  `poster.jpg` with fixed types (`video/mp4`, `text/vtt; charset=utf-8`, `image/jpeg`) and Range support.
- `POST /api/admin/jobs/:id/approve` `{ note? }` only from ready_for_review; `POST .../reject` `{ note? }` from
  queued (before the worker takes it: a wrong file), ready_for_review or failed. The note is at most 1,000
  characters. A reject also deletes the raw recording at once when the worker never took it (the upload is still
  `complete`: a queued job, or one that failed before its download); a recording the worker confirmed was
  already deleted then.

The **Job** JSON (dashboard and worker): `{ id, unitId, slug, title, summary, status, step, createdAt, updatedAt,
heartbeatAt, upload: { id, filename, ext, size, chunkSize, chunks, receivedCount, sha256 } | null, answers,
extras: { chapters, callouts }, outputs: string[] (names present), report (parsed outputs/report.json, or null),
result (the worker's last result, or null), lessonId, note }`. It never holds usernames, tokens, cookies or file
contents.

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
- **Outputs** `preview.mp4`, `poster.jpg`, `captions.vtt`, `report.json`, `render.json` only (`invalid_name`), only
  while processing, so the preview an admin approved is the one that gets published. Each file is written to a
  temporary name and renamed into `UPLOAD_DIR/outputs/<jobId>/`. Send a `Content-Length`: a bigger one gets a
  413 at once, and a body sent without one is cut off (connection closed) as soon as it passes the limit.
- **Publish-video** only while publishing: copies `outputs/preview.mp4` to `MEDIA_DIR/videos/<slug>-720p.mp4`
  (temporary name, then rename) and answers `MEDIA_PUBLIC_ORIGIN/videos/<slug>-720p.mp4`. If that file exists and
  another job (or a person) put it there, it is replaced only by the very same bytes; otherwise
  `409 video_exists` (move or delete the old file on the VM first). A job may rewrite a file it published itself.
  `409 missing_output` without a preview. Published videos are never cleaned up.

### Housekeeping (in `index.ts`)

- Every 5 minutes (and at startup) a sweep moves jobs whose heartbeat is older than 30 minutes back: processing
  to queued, publishing to approved. The worker's next status call for that run gets `409 invalid_state`, and
  a later claim starts the job again.
- Every hour, next to the session purge: uploads with no new chunk for 48 hours are deleted (the job fails);
  raw files the worker confirmed are deleted if still there; the outputs (and any raw file left) of jobs
  published or rejected more than 30 days ago are deleted. (A reject deletes a raw file the worker never took
  straight away, see the reject route.)
- Both timers are `unref()`ed and cleared by `shutdown()`.
- The server's own log names job ids and events only: never usernames, tokens, cookies or file contents. Startup
  warnings (`logWarn`, by default `console.warn`) give counts only.

### The dashboard files

`npm run build:admin` builds `dist-admin/` (`vite.admin.config.ts`, base `/admin/`). When `ADMIN_DIST_DIR` exists
at startup the server serves it at `/admin` (`admin.html` for `/admin/` and for any path under it without a file
extension, hashed `/admin/assets/*` cached for a year), with `X-Robots-Tag: noindex`, before the 404 handler. The
dashboard calls `/api/auth/login` and `/api/admin/*` on the same origin.

## Data

SQLite in WAL mode (`tangent.db`, plus `-wal` and `-shm` files while running). Keep `data/` out of
git. To back up a live database, run `scripts/backup-db.ts` (`VACUUM INTO`, safe while the server runs),
or copy the files while the server is stopped. Expired sessions are purged at startup and every hour.
Uploads and job outputs live in `UPLOAD_DIR` (default `data/uploads/`), which the backup doesn't copy: the
worker keeps its own copy of each recording, and outputs can be made again.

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
