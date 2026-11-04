# Tangent

Free, Khan-style study site for Ontario high-school math, starting with Grade 12
**MCV4U Calculus & Vectors**. Every lesson is a video, ~20 min of practice with instant,
misconception-aware feedback, and a ~20 min timed quiz. Progress saves in the browser with no
sign-up; an optional username + password account syncs it across devices.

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
the API; the Vite proxy follows it.

## Layout

| Path | What |
|---|---|
| `src/engine/` | Seeded problem generation, answer checking (Compute Engine), session builders |
| `src/content/` | Course outline and skill generators (`mcv4u/skills/*`) |
| `src/lib/progress/` | Local progress store, mastery rules, account sync |
| `src/components/` | UI kit, layout, video player, problem UI, progress dashboard |
| `src/pages/` | One file per route (lazy-loaded) |
| `server/` | Express 5 + SQLite: accounts, progress sync, media with Range support |
| `media/` | Lesson videos, posters and captions served at `/media/*` |

## Bundles

The app shell is about 135 kB of gzipped JS, and pages that show maths add KaTeX (~80 kB). The answer checker's maths engine
(`compute-engine-*.js`, ~1.6 MB gzipped) and MathLive (~220 kB gzipped) are separate chunks,
loaded only by the practice, quiz, review and worksheet pages.
