# Tangent redesign in the imdday.ch style

Owner request, Nov 26 2026: redesign the whole site, admin dashboard included, to look like https://imdday.ch/: its colours, type, layout and motion. Work happens on the local branch `redesign` and ships in one release when every page is done. Until then `master` stays releasable.

We build our own code and use only our own images and words. Never copy imdday's code, shaders, images, copy or font files (their font, Neue Montreal, is a paid licence).

## 1. Owner decisions (Nov 26)

| Topic | Decision |
|---|---|
| Colours | imdday's grey and white, with the grey darkened just enough for white text to pass 4.5:1. |
| Text direction | All text horizontal (imdday's hero words and nav are vertical; ours are not). |
| Homepage hero | A 3D ring of lesson-video covers. Hovering a cover brings it forward, turns it to face the screen, enlarges it and plays a short muted preview with the lesson title on it. |
| Homepage section 2 (imdday "Lineup") | One row per unit. Hovering a unit slides its lessons down under it. |
| Sections 3 and 4 (imdday "Timetable", "Getting there") | "Tests and exam" as timetable rows; "How Tangent works" as two columns (Learn, Practice). |
| Section 5 (imdday "About" large copy) | A quote from the owner and one from the teacher, signed with first names and a short role on Tangent ("Neelesh, builds Tangent"; "the teacher, teaches the lessons"). Drafted, and **hidden in production until both approve the exact words** (`QUOTES_APPROVED` in `src/config.ts`). Never state the teacher's job (his occupation). |
| Footer | imdday's white footer with four columns. |
| Libraries | `gsap@3.15.1` (owner asked) and `three@0.187.0` (owner approved for the glass look), both pinned exactly. No Lenis, no ScrollSmoother, no `@gsap/react`. |
| Motion | imdday's scene motion plus GSAP scroll reveals, parallax and staggers (imdday itself has almost no text motion; the owner asked for more). |

Owner rules that still hold: keep every existing section and feature (a stripped-down redesign was rejected on Nov 5); keep the headline "Learn calculus properly: understand it, then apply it."; no em dashes, city names or course codes in anything a student sees; " · " as the title separator; Canadian spelling; no header search and no theme toggle in the header; 44 px touch targets; no sideways scroll at 320 and 375 px; dark mode; keyboard access.

## 2. What imdday.ch does (measured Nov 26, summary)

- One fixed full-screen WebGL canvas behind the page (three r181, one `InstancedMesh` of 47 thin square plates on a ring of radius 1, each plate in a plane through the ring's centre, like a rolodex; each plate twisted within its own plane from -180 to +180 degrees around the ring). Unlit shader: faces sample a 2x2 image atlas; the thin edges sample the image border blurred, which reads as thick glass; edges brightened and slightly transparent; film grain.
- Idle motion: the ring turns slowly, the twist drifts, and image bands travel around the ring.
- Every section (and every lineup row) carries a scene config: scale, position, rotation, speed, spin, fade, tilt, image set. The active config is the last trigger above the bottom of the viewport. Values spring to the new config (stiffness 50, damping 20, mass 1, no overshoot, about 1 s), and image sets crossfade over 250 ms.
- Page load: body fades in after fonts load; the ring then reveals over 5 s, nearest cards first.
- Native scroll, no smoothing. No hover effects on the scene, no text reveals, no parallax.
- Grey `#b2b2b2`, all text white (2.1:1, fails AA), footer white with grey text.
- Type: one grotesque at one weight, sizes linear in vw. Body about 19.7 px at 1440 (10 px on phones, too small for us).
- Grid at 1440: 141.5 px side padding, a 222 px left column for small labels, then a wide column for huge text, then a narrow arrow column. Rows divided by 1 px lines.
- Nav: fixed top right, collapses to initials once you scroll, expands on hover. A white "Tickets" pill.

## 3. Design system

### Colours (tokens in `src/index.css`)

Light theme ("grey") and dark theme ("graphite"). Monochrome like imdday: the old cobalt brand scale and marigold accent become whites and greys; hue stays only where it carries meaning (right, wrong, warning, mastery levels).

Light, starting values (the foundation step tunes them and the tests enforce the ratios):

| Token | Value | Use and requirement |
|---|---|---|
| canvas | `#6e6e6e` | page and WebGL clear colour; white text 5.1:1 |
| surface | `#676767` | panels |
| surface-2 | `#5f5f5f` | muted panels, hovers |
| ink | `#ffffff` | all body text |
| muted, faint | `#f4f4f4` | secondary text; still 4.5:1 on canvas, surface and surface-2 (hierarchy comes from size, as on imdday) |
| line | about `#5a5a5a` | dividers (decoration) |
| field | about `#d6d6d6` | form borders, 3:1 on all three backgrounds |
| brand-600, brand-500 | `#ffffff` | filled buttons, selected fills, focus |
| on-brand | `#6e6e6e` (canvas) | text on white pills, 5.1:1 (imdday's pill look) |
| brand-50, brand-100 | about `#585858` | selected tint; white text 4.5:1 or more |
| brand-ink | `#ffffff` | link text (underlined) |
| success, danger, warning | light tints | 4.5:1 on canvas, surface, surface-2 and on their `-soft` fills |

Dark: canvas `#141414`, surface `#1c1c1c`, surface-2 `#242424`, ink `#ffffff`, muted about `#b8b8b8`, faint about `#a3a3a3`, field about `#767676`, brand-600 `#ffffff`, on-brand `#141414`.

Rules:
- Every token change goes in all three blocks (`@theme`, the device-setting dark block, the `data-theme='dark'` block) and the `data-accent` blocks.
- Update `src/formControls.test.ts`, the hex copy in `src/admin/contrast.test.ts`, the `theme-color` metas in `index.html` and `admin.html`, and `public/site.webmanifest`.
- Print pages keep black on white: pin the paper colours inside `.tg-worksheet` / `.tg-sheet` so token changes never reach them.
- Footer: white in both themes, text `#5c5c5c` (6.7:1).
- Text on the moving ring: our covers are white whiteboards, so white text on them would vanish. The ring draws cards dimmed (50 percent brightness in the hero, unit and mono sets, 38 percent in "quiet", slightly desaturated; `stageContrast.test.ts` checks white text at 4.5:1 over the brightest 1 percent of every cover) except the card in focus, and text over the ring gets a soft shadow. Check every text block over the ring in the browser.

### Type

- One family: **Inter Tight** (OFL), from Google Fonts like today's fonts (so the Privacy page sentence about Google Fonts stays true). Weights 400 and 500; display text uses 500 with about -0.01em tracking. JetBrains Mono stays for code-like text. KaTeX and MathLive keep their own fonts.
- Fluid scale (imdday's sizes at 1440, with our minimums for reading on phones):

| Role | Size | Line height |
|---|---|---|
| body (`--text-body`) | `clamp(1rem, 0.86rem + 0.45vw, 1.25rem)` | 1.35 |
| label (left column) | `clamp(1rem, 0.25rem + 2.4vw, 2.75rem)` | 1 |
| medium (row titles, column titles) | `clamp(1.5rem, 1.1rem + 1.6vw, 2.65rem)` | 1.05 |
| large (quotes, About) | `clamp(2rem, 1.1rem + 4.2vw, 5rem)` | 1 |
| huge (page and section titles, unit names) | `clamp(2.4rem, 0.45rem + 7.4vw, 7.25rem)` | 0.9 |

- Spacing: `--pad` (side padding) `max(1rem, -2.1rem + 12.2vw)`, capped at 9rem; `--left-col` `1.2rem + 14.1vw` from 768 px up; row padding `calc(10.8px + 2.56vw)`.

### Layout grammar

- Rows like imdday's lineup and timetable: a left column for small labels (unit number, minutes, dates), a wide column for the huge title, an arrow column; 1 px dividers.
- Section titles in the huge size, left-aligned to the content edge.
- Phones: the left column shrinks to about 4.5rem and long titles wrap; side gutter at least 16 px.

### Components to restyle once, used everywhere

`Button` (white pill with canvas-grey text; secondary: outline; ghost: underline), `Card` (flat panel, no heavy shadow), `Badge`, `Tabs` (underline in white), `Dialog`, `SelectMenu`, `Tooltip`, `progress/styles.ts`, a new `PageHeader` (eyebrow in the left column, huge title, description), a new `Row` / `RowList`, a new `Columns`.

## 4. Motion

Shared code in `src/lib/motion/`:
- `loadGsap()`: dynamic import of gsap, ScrollTrigger and SplitText, registered once; never in the entry chunk.
- `useGsap(scopeRef, setup, deps)`: `gsap.context()` in `useLayoutEffect`, reverted on unmount (safe under StrictMode).
- `motionAllowed()`: false when the OS asks for reduced motion or the Settings "Always reduce" switch is on (`usePrefersReducedMotion()` already combines both; the CSS kill switch does not reach GSAP).
- `ScrollTrigger.refresh()` after fonts, images and lazy routes load.

Presets:
- **Reveal:** headings split into lines (SplitText, masked), `yPercent: 100 -> 0`, 0.9 s, `expo.out` (`cubic-bezier(0.19, 1, 0.22, 1)`), stagger 0.08 s, when the top reaches 85 percent of the viewport, once.
- **Rows:** fade and rise 24 px, stagger 0.06 s.
- **Parallax:** section titles and columns drift at different speeds (`data-speed`, ScrollTrigger scrub). Never on body text a student is reading.
- **Unit rows:** on hover or focus the lesson list opens (height tween 0.5 s `power3.out`), lessons stagger in (0.05 s), the arrow turns.
- **Nav:** collapses to initials after scrolling (0.3 s), expands on hover or focus.
- **Route change:** the new page fades in (0.4 s) and its title reveals; the ring springs to the new page's config.
- **Reduced motion:** the ring is still (a fixed pose, no idle motion), reveals and parallax are off (content shows at once), the hovered card comes forward instantly, and previews do not autoplay (poster and title only).

## 5. The 3D ring (`src/components/stage/`)

- A fixed canvas behind the page on: Home, Units, each Unit page, 404, Privacy. Not on lessons, practice, tests, exam, review, progress, settings, account or the admin (students read and work there). It mounts once in `AppLayout` and survives route changes; each page or section sets a config.
- three.js, our own shader. 16:9 plates (posters are 16:9; square crops cut the teacher off in 11 of 14), about 42 to 48 instances on a ring, rolodex arrangement with the twist, thick-glass edges, grain, dimmed except the focused card.
- Covers: one WebP atlas built from the posters (`site/media/covers/atlas.webp` plus `atlas.json`), each instance mapped to a lesson; image sets per section (all lessons in the hero, one unit's lessons on that unit's row and page, a greyscale set for "Tests and exam" and "How Tangent works").
- Configs per section with springs (stiffness 50, damping 20, mass 1), crossfade 250 ms; slow idle turn; small pointer parallax (a few degrees).
- **Hover (the owner's request):** raycast to the instance; that card leaves the ring, turns to face the screen and grows to about 40 vw (GSAP, 0.6 s, `expo.out`) while the ring slows. Once it faces the screen, an HTML overlay sized to the card's screen rectangle crossfades in: a `<video muted playsinline loop preload="none">` teaser and the lesson title, "Lesson 1.5 · 9 min" and "Watch lesson". Click opens the lesson. Pointer leaves: the overlay fades out and the card flies back.
- Touch: the first tap brings a card forward and plays it; tapping the overlay opens the lesson; tapping elsewhere sends it back.
- Accessibility: the canvas is `aria-hidden`; every lesson is reachable as a normal link in the units list, and focusing a lesson link there brings its card forward.
- Performance: the stage chunk (three plus our code) loads after first paint, only on ring pages; device pixel ratio capped at 2 (1.5 on phones); rendering stops when the tab is hidden or the page has no ring; one teaser plays at a time; no teasers with Save-Data. No WebGL: a static collage of covers.

### Teasers and covers

- `site/media/teasers/<stem>.mp4`: 5 s, muted, 640 px wide, H.264 CRF 28, faststart (about 60 KB each). `<stem>` is the poster's file name.
- `site/media/covers/<stem>.webp` (640x360) and the atlas.
- Start time: optional `video.teaserT` on a lesson; otherwise 8 s into the first chapter after 0 s whose title starts with "Example" (else the second chapter), kept inside the video. (Two related rates lessons call their 0 s intro "Example", where the teacher is still at the frame edge.)
- After a video is replaced from the admin dashboard, run `node scripts/make-teasers.mjs` from `site/` and commit: that drops the old teaser and cover and rebuilds the atlas. Until then deploy-pages skips the replaced lesson's ring files with a warning, and `make-teasers.mjs --check` fails.
- `site/scripts/make-teasers.mjs` makes them from `deploy/web-videos/<stem>-720p.mp4` (never `site/media/videos/*-720p.mp4`, which are stale), idempotent through `site/media/teasers/teasers.json`; `--check` fails when a published lesson has none. `deploy-pages.mjs` copies `teasers` and `covers` like posters.
- Videos published later from the admin dashboard fall back to their poster with no teaser until the worker learns to make one (follow-up).

## 6. Pages

- **Home:** hero (ring behind; the headline in large horizontal type; the existing CTA logic, Up next, review and streak chips), units (rows, lessons slide down), Keep going (returning visitors), Tests and exam (rows), How Tangent works (two columns), quotes (hidden until approved), account strip, footer.
- **Units:** huge title, unit rows (same component as Home).
- **Unit:** huge unit title; lessons as rows that open into a panel (summary, Learn and Practice details, printables), like imdday's opened lineup row; skills; unit test row; unit resources; previous and next unit. Ring shows this unit's covers.
- **Lesson:** no ring. Eyebrow "Lesson N.M", huge title, goals, mastery, the video player (dark chrome unchanged), Up next, notes and transcript tabs, pager. All features kept.
- **Practice, unit test, exam, challenge, review:** focus mode; new tokens and type, no scroll effects.
- **Progress, Settings, Account, Privacy, 404, route error:** huge titles, rows and columns.
- **Print pages:** unchanged on paper.
- **Admin:** new tokens, type, sidebar and header; same structure; no ring and no scroll effects. Chart colours rechecked at 3:1 on the new surfaces.
- **Header:** fixed, transparent; the Tangent mark top left in white; right side: Units, My progress, Review, the account menu and a white pill (Start learning / Continue). Collapses to initials after scrolling on desktop. Phones keep the bottom tab bar, restyled.
- **Footer:** white, four columns with "↖" before each link: Learn, You, Tangent, Credits. Every current link and line stays.

## 7. Checks before release

- `tsc`, `oxlint`, the full vitest suite; every test that pins classes or token hexes updated, never weakened.
- New tests: token contrast for every text and non-text pair in both themes; unit rows (`aria-expanded`, links through `paths`); teaser manifest; ring config and spring maths (pure functions).
- Browser, with content loaded: 320, 375, 768, 1024 and 1440 px; light and dark; reduced motion from the OS and from Settings; keyboard only; no WebGL; a throttled network. Lighthouse on `/`.
- Then commit, merge to `master`, and release in the usual order (site only unless server code changed).
