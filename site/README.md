# Tangent

Free, Khan-style study site for Ontario high-school math, starting with Grade 12
**MCV4U Calculus & Vectors**. Every recorded lesson is a video, written notes and ~20 min of
practice with instant, misconception-aware feedback; each unit ends in a timed unit test (30 min
target) and the course in one timed exam (90 min target). Every skill is covered first, so a limit
can run past its target; `npx tsx scripts/measure-assessments.ts` prints the current numbers.
There are no lesson quizzes. Progress saves in
the browser with no sign-up; an optional username + password account syncs it across devices.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the product spec, module contracts and
data model, and [`server/README.md`](server/README.md) for the API, environment variables and
deployment notes.

## Requirements

Node 22.5+ (the server uses the built-in `node:sqlite`). Developed on Node 25.

## Scripts

```sh
npm install
npm run dev        # Vite on :5173 + API on :8787 (Vite proxies /api and /media)
npm test           # Vitest: engine, progress/sync, UI helpers, server
npm run build      # typecheck (tsc -b) + production bundle into dist/
npm start          # production: API + /media + dist/ on :8787
npm run lint       # oxlint
```

Run the two halves separately with `npm run dev:web` / `npm run dev:api`. Set `API_PORT` to move
the API; the Vite proxy follows it. Dev ignores `PORT` (see `server/README.md`).

## Publish (GitHub Pages, https://stayonthetangent.ca)

```sh
bash scripts/publish-committed.sh             # publish the committed HEAD (safe: builds in a throwaway worktree)
bash scripts/publish-committed.sh --dry-run   # build and stage only
bash scripts/check-committed.sh               # tsc + oxlint + vitest on the committed HEAD (slow; run in the background)
node scripts/deploy-pages.mjs --push          # what publish-committed.sh runs inside the worktree
```

Commit first, then publish: `publish-committed.sh` builds from a clean worktree of the commit, so
uncommitted work in the tree never reaches the live site. `deploy-pages.mjs` writes the `CNAME`
file for the custom domain on every deploy.

The static build (`VITE_STATIC_SITE=1`) has no server of its own, so "Report a mistake" is off and
every lesson plays its 720p file; progress always saves in the browser. The optional accounts/sync talk
to the API host given by `PAGES_API_ORIGIN` (built in as `VITE_API_ORIGIN`, default
`https://api.stayonthetangent.ca`, see `server/README.md` "Live deployment"); `--push` checks its
`/api/health` before building and refuses to publish while it is down. `PAGES_API_ORIGIN=` (empty)
builds the account-less site. It reads the lesson videos from `../deploy/web-videos/<id>-720p.mp4` (each must stay
under GitHub's 100 MB file limit), publishes only the built site and media (no source code), and
keeps the preview out of search engines (`noindex` + `robots.txt`). Without `--push` it only
stages the site in `../deploy/site`.

## Layout

| Path | What |
|---|---|
| `src/engine/` | Seeded problem generation, answer checking with our own parser (`parse.ts`, `latex/parser.ts`, `latex/evaluate.ts`), session builders and assessments. `@cortex-js/compute-engine` is only a reference in `latex/differential.test.ts`; the site never loads it. |
| `src/content/` | Course outline and skill generators (`mcv4u/skills/*`) |
| `src/lib/progress/` | Local progress store, mastery rules, account sync |
| `src/components/` | UI kit, layout, video player, problem UI, progress dashboard |
| `src/pages/` | One file per route (lazy-loaded) |
| `server/` | Express 5 + SQLite: accounts, progress sync, media with Range support |
| `media/` | Lesson videos, posters and captions served at `/media/*` |

## Bundles

The app shell is about 135 kB of gzipped JS, and pages that show maths add KaTeX (~80 kB). The answer checker
(`src/engine/latex/`, ~14 kB gzipped) and MathLive (~220 kB gzipped) are separate chunks,
loaded only by the pages that take answers: practice, unit tests, the exam, challenges, review and worksheets.
