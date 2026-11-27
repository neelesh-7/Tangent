# Tangent redesign in the imdday.ch style

Owner request, Nov 26 2026: redesign the whole site, admin dashboard included, to look like https://imdday.ch/: its colours, type, layout and motion. Work happens on the local branch `redesign` and ships in one release when every page is done. Until then `master` stays releasable.

We build our own code and use only our own images and words. Never copy imdday's code, shaders, images, copy or font files (their font, Neue Montreal, is a paid licence).

## 1. Owner decisions (Nov 26)

| Topic | Decision |
|---|---|
| Colours | imdday's grey and white, with the grey darkened just enough for white text to pass 4.5:1. |
| Text direction | All text horizontal (imdday's hero words and nav are vertical; ours are not). |
| Homepage hero | A 3D ring of lesson-video covers behind the page (reworked after the owner's review of the preview, section 5). A cover opens only where no text is, in the browse section after the units: hovering or tapping it grows it in place, turns it part way to the viewer and plays a short muted preview on it, with its title in a caption beside it. The units list opens the active lesson's cover in the array beside the text. |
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

Reworked after the owner's review of the preview (Nov 26): one card per video, unit groups with labels, cards open in 3D and only where no text is, a browse section, the units section as an array beside the text, and continuous transitions between sections. Reviewed again Nov 27: the browse ring now shows all 14 covers all the time, facing the viewer; every card turns calmly between the browse section and its neighbours; every lesson row reaches the reading line; Keep going takes the ring back to a calm setting; phones get bigger, tappable covers and a darker ring behind text; labels never rest half shown.

**Where.** A fixed canvas behind the page on Home, Units, each Unit page, 404 and Privacy; not on lessons, practice, tests, exam, review, progress, settings, account or the admin. It mounts once in `AppLayout` and survives route changes. Pages set a default (`useStagePage`) and sections their own (`useStageSection`); presets in `presets.ts`: `hero`, `array` (the units section), `browse`, `units`, `unit`, `mono` (Tests and exam, How Tangent works), `quiet` (404, Privacy, quotes, Keep going, the account strip). Every home section after the browse section sets its own calm setting with no labels (`homePage.test.ts`).

**Cards.** Exactly one per published lesson with a video, each once, in course order (`stageLessons()`: 14 now); the `InstancedMesh` is sized from that list, one draw call, our own shader (16:9 plates, thick-glass edges, grain). Cards of a unit sit together; between units the gap is 2.5 card spacings (`UNIT_GAP`, `cardSlots`). Ring arrangements: rolodex (`face` 0: every plate in a plane through the ring's axis, twisted around the ring) or carousel (`face` 1: plates face outwards), and in the browse section every plate facing the viewer (`facing` 1, below). Cards are drawn bigger in the rolodex so 14 fill it. No card is ever faded out.

**Unit labels.** One per group, "Unit 1 · Derivatives" ("Unit 1" alone under 640 px, so three fit a phone's ring; `stageGroups`, `shortUnitTitle`), HTML in the ring's layer (aria-hidden), white on a dark backing (`rgb(0 0 0 / 0.74)`, 4.5:1 over a white cover), placed every frame from the group's projected position: on a ring centred on the group and just above its topmost card on screen (a group on the ring's side is a column of cards), a tab on the top left corner of the group's first card in the array. Shown only where a setting has `labels` (the browse section and the units array). A label is on or off, never left part way: it turns on once what it should show passes 0.65 and it is clear of page text, and off below 0.35 (`labelOn`, `LABEL_HYSTERESIS`), so a page parked half way through a morph shows it whole or not at all; only the change fades (0.15 s out, 0.22 s in, `fadeToward`, never in a single frame), and it keeps moving with its group while it fades. It is off while the cards morph between the ring and the array, where the open card has grown or its caption is, within 12 px of the header or the tab bar, and on the phone band. It never shows over page text: the line boxes of the text in `<main>` and the boxes of its links, controls and icons are measured in page coordinates (`obstacles.ts`, again when the page changes and every half second while a label shows), and a label fades with its distance from them, at once, gone within 4 px (`textClearance`), however fast the page scrolls; one that stays within the fade's 44 px turns off, so this only shows in motion. Where two labels would overlap, the open card's group and then the nearest group keep theirs and the other fades out (a label already showing keeps its place a little longer, so two never swap back and forth).

**Transitions.** Every section's setting blends in continuously with the scroll: from its top at 100% of the viewport height to 35% (`TRANSITION`, smoothstep), each later section over the earlier ones, the page default first (`blendConfigs`). A section may start its blend elsewhere or take longer (`useStageSection(ref, config, { from, span })`): the browse section starts once its top is 60% down (`BROWSE_SECTION`), and the sections right after it (Keep going, Tests and exam) blend over 85% of the screen (`AFTER_BROWSE`). The numbers, the image sets and the ring-to-array `layout` all blend; the engine eases the result with a critically damped spring (stiffness 20, settled in about 1.5 s, no overshoot), so scrolling, scrolling back and flinging never jump. The ring morphs into the array card by card (each card's pose interpolated, `staggeredMorph`). Orientations never jump from one frame to the next (`CardPoser`): plain shortest-way slerp between a card's place on the turning ring and its place in the array flips to the other way round the moment the two pass half a turn apart, which turned covers over in one frame; the blend now keeps to the way it took last frame (`slerpContinuous`) and takes the short way again only where both meet, near either end. An open card that has to show its other face to the viewer turns over at most 6 radians a second (`TURN_OVER_RATE`, about half a second) instead of flipping. `stageMath.test.ts` steps every pair of neighbouring settings on Home (new and returning visitors), the Units page and a Unit page (1/400 of the blend a step, both ways, the ring turning, at 1440, 900 and 375 px, with and without an open card) and checks that no card turns more than 0.12 radians in a step; the old blend fails it.

Into and out of the browse section each card turns along one fixed arc, the short way, at the scroll's own pace. The engine springs a second blend, of the settings whose cards do not face the viewer (`StageBlend.rest`); from it and the blend it gets the two ends of the turn (`facingEnds`): the card's orientation on the neighbouring setting's ring alone, and facing the viewer from its place on the browse section's own ring. Both stay put while the blend moves, so the card turns on one great arc between them (`slerpContinuous`), by `facingTurn`, which undoes the blend's smoothstep so the turn is spread evenly over the scroll. From the units array the cards morph straight to facing the viewer (the array setting's own ring is never seen). Nothing there turns a card in time: the twist no longer settles into a gap in the browse section (that whirled cards in their own planes by up to 170 degrees in a third of a second, Nov 27). `stageMath.test.ts` walks the home page one pixel at a time between where the browse section and the next section (Tests and exam, or Keep going) hold the ring, both ways, the pure blend: no card turns more than 30 degrees in any 100 px of scroll on a 900 px screen (the same share of a shorter one), and none turns more than 0.1 radians further than from where it starts to where it ends. Measured in the browser scrolling at 200 to 600 px a second (1440, 900 and 375 px): 20 to 30 degrees per 100 px at most (by size and direction), a peak of 0.7 to 1.5 radians a second (12.8 before), and scrolling up no card goes more than 0.03 radians past where it ends.

**Opening a card, only where no text is.** Hover and tap open a card only in the home page's browse section (`browse` preset: at least 85% of the blend, the section filling 80% of the screen between the header and the bottom, and at least 20 px of the card showing inside it where it rests; `hoverAllowed`). It is never refused for its size: as it grows it is kept inside the section's part of the screen, drawn smaller if it must and moved in from an edge (`keepInside`), so a card at the screen's edge opens too. Never in the hero, the units list column, Tests and exam, How Tangent works, the quotes or other pages. There a moving mouse that rests on a card's resting place (90 ms; `restQuads`, also where the open card has grown over it, `keepsOpen`) grows it in place in 3D: about 1.6x, pulled 12% towards the camera, turned most of the way to face the viewer, still in perspective (`expandPose`); its neighbours ease apart along the ring (`spread`), the ring slows to 15%, all on a critically damped spring (about 0.8 s, interruptible, no flicker between cards). Hover follows `stepHover`: the open card closes 240 ms after the pointer leaves it (time to reach its caption) and coming back opens it again, also while it is still closing, and so does going to another card and back; only a card sent back by Escape or a scroll is held, so it does not open again under a resting mouse, until the mouse has been seen off it (`pickPastHeld`). The pointer cursor shows exactly where a click opens a lesson. The caption ("Lesson N.M · M min", the title, "Watch lesson") fades in beside the card on a dark backing, never over it, and where it covers least of the other cards, the neighbours just pushed apart included (`placeCaption`: right, left, under or over the card, each aligned three ways; it keeps its place unless another covers clearly less). After 300 ms the lesson's teaser plays on the card itself as a video texture (one at a time; not with reduced motion or Save-Data). A click on the card or the caption opens the lesson (ctrl, cmd or shift: a new tab). Touch: a tap on a card, or within 20 px of one (the nearest), brings it forward with its caption, a second tap or the caption's link opens it, a tap elsewhere sends it back. Checked in the browser (Nov 27): every one of the 14 covers opens on a tap at 320x568, 320x640, 375x667, 375x812 and 414x896, the ring turning and with reduced motion, and its grown card stays on screen. Escape, or scrolling a quarter screen, sends it back.

**Browse section** (`components/home/BrowseLessons.tsx`), right after the units: 125svh with no text, its setting blending in once its top is 60% down the screen. Every cover, all 14, shows all the time: a slowly turning ring of the three labelled unit groups seen from above, each card facing the viewer, upright and fanned out a little from the ring's middle (`facing` 1, `browseFacing`, `BROWSE_FACE`: it depends on the card's place only, so it is continuous all the way round and the ring turns smoothly). No card is ever edge on (each faces the viewer within 25 degrees), none fades, and none is more than about a third covered by its neighbours. A wide screen draws the ring inside 16 px gutters (`ringFitScale`); a screen held upright sees it more from above and a little lower, so it is rounder and its labels clear the header; on a phone the covers are drawn bigger (`phoneCard`) and the ring is sized so every cover, the furthest included, is at least 64 px wide (`BROWSE_MIN_CARD_PX`, `browseMinScale`): it runs past the screen's sides as it turns (the canvas is fixed, nothing scrolls sideways) and the labels stay on screen. Measured over 20 s in the browser (Nov 27): 14 of 14 covers on screen at 1440, 900, 375 and 320 px, light and dark, none faded, the narrowest 114 px at 1440 and 63 px on phones, three labels shown. A visually hidden heading "Browse every lesson" and a note that every lesson is also listed in the units section.

**Units section** (`UnitsOverview`, on Home and the Units page): the text in the left column (ending at 60% of the width from 768 px, at 52% less 1rem from 1024), the covers on the right as an array like imdday's "Getting there": a long tilted column fanned down the right half, in perspective, grouped and labelled by unit (`arrayFrame`, `arrayCardPose`). At every desktop width every card in view, and the active card at its full size, stays at least 28 px right of the text column and on screen (`unitsTextRight`, `ARRAY_TEXT_GAP`): narrower screens draw the array smaller and further right. The left column: the curriculum note and strands, then each unit with a medium title and its published lessons as compact rows (number, title linking to the lesson, minutes, status), and "Coming soon: Vectors". The active row (`useActiveLesson`: the row under the mouse once it really moves, else keyboard focus, else the row nearest the reading line at 45% of the viewport as the list scrolls) is marked by a bar and a tint, and its card grows in the array (about 1.75x on screen, a little forward, full brightness, playing its teaser) while the array slides so it stays near the vertical middle and its neighbours slide apart, keeping the gaps between units (`slide`). While the page scrolls under a resting mouse the reading line leads (browsers report the rows passing under a still pointer as hover); hover takes over again after a real pointer move. A row is active, and its card open, only while the units section holds the ring by itself (`useStageSectionHolds`, `sectionHolds`; the engine also checks the blend is settled, `SETTLED_MIN`): as soon as the browse section starts to blend in (or before the units have fully blended in), the card closes back into the array and dims to the preset's level, so it never swells or lights up under the text; the array stays centred on the reading line's card meanwhile, so it does not slide away as it morphs. So that every row, the last one included, gets its turn first, the browse section's blend starts only once its top is 60% down and the section ends 8svh lower than before: the last row passes the reading line before the ring leaves the array (`activeLesson.test.ts`, with the layouts measured at nine screen sizes; in the browser lessons 3.1 to 3.4 each open by the reading line and 3.4 by hover at 1440, 375 and 320 px). Phones (under 768 px): the text fills the screen and the array is a dimmed band behind it; the active card grows a little and keeps the phone's level while the rest of the band is darker still; no labels, no hover.

**Unit page:** `set: { unit }` keeps the whole ring with this unit's group brought out (the others 74% size and 62% brightness). Hovering or focusing a lesson row's title grows its card in place (dimmed like the rest, since the page's text is over it) and turns the ring to bring it into view; nothing pops out over the text, and the card stays closed while the lower section's setting blends in.

**Contrast.** Cards are dimmed to at most half brightness wherever text can be over them (`stageContrast.test.ts` checks white text at 4.5:1 over every cover with every preset, edges and sides included); an open card is drawn at full brightness only where no text is over it (the browse section, and the desktop array once it has fully formed beside the text), and a lesson row's card closes before any transition begins. Checked in the browser by hiding the page and measuring the brightest 1 percent of the ring under every line of text through the units-to-browse transition (4.9:1 or more at 1440, Nov 26). On a phone the text covers most of the screen and the cards are drawn large, so a whiteboard's white reaches the text at full resolution (the band's active card measured 4:1 and a unit page's bottom 4.2:1, Nov 27): there the whole ring is a step darker (`SHADE.phone` 0.8; not the browse section, where no text is), and the band darker still (`SHADE.band`) but for its active card; `stageContrast.test.ts` checks every preset, the band and its active card and a unit page on a phone against a pure white board and the film grain's most (4.8:1 or more). Measured again (Nov 27, 375 and 320 px, Home's band, the Units page's band and a unit page down to the footer): 5.1:1 or more in the light theme (the page's grey itself) and 6.5:1 or more in the dark.

**Reduced motion** (the OS or "Always reduce motion"): a still pose with no turning; a new section setting comes in as a 0.16 s crossfade; cards open and close at once; no teasers. Turning it on or off takes effect at once, also while the page rests between two sections (the ring snaps to the section holding most of the blend, never staying half-morphed until the next scroll).

**Accessibility.** The canvas and the labels are aria-hidden; every lesson is a normal link in the units list, and focusing one there opens its card; the caption is a real link, focusable only while shown.

**Performance.** One instanced draw call, no allocations in the frame loop, device pixel ratio capped at 2 (1.5 on phones), the stage chunk (three plus our code) loads after first paint and only on ring pages, rendering sleeps when the tab is hidden or the page has no ring, one teaser texture at a time. No WebGL: `StageFallback`, a still collage of the covers, each lesson once.

**Tests.** `stageMath.test.ts` (card count equals the published lessons with no duplicates, unit gaps larger than the spacing within a unit, scroll blending continuous for one-pixel steps up and down, no hover in any text section at any scroll position, springs, the array beside the text at every desktop width, opening in place and kept inside the browse section, a tap near a card, the caption keeping off the other cards, orientation through every transition, the calm turn into and out of the browse section, the browse ring showing every cover face on at every turn and big enough to tap on a phone, hover reopening after leaving and coming back and opening the card whose place the mouse rests on, the units section holding the ring, the labels' fades and hysteresis), `stageContrast.test.ts` (with the phone's ring), `activeLesson.test.ts` (every row of the units list on the reading line before the browse section blends in), and the home and unit page tests.

### Teasers and covers

- `site/media/teasers/<stem>.mp4`: 5 s, muted, 640 px wide, H.264 CRF 28, faststart (about 60 KB each). `<stem>` is the poster's file name.
- `site/media/covers/<stem>.webp` (640x360) and the atlas.
- Start time: optional `video.teaserT` on a lesson; otherwise 8 s into the first chapter after 0 s whose title starts with "Example" (else the second chapter), kept inside the video. (Two related rates lessons call their 0 s intro "Example", where the teacher is still at the frame edge.) Lesson 2.1 starts at 391.5 s (a full board, the teacher writing y″; the default showed a nearly empty board, Nov 27).
- After a video is replaced from the admin dashboard, run `node scripts/make-teasers.mjs` from `site/` and commit: that drops the old teaser and cover and rebuilds the atlas. Until then deploy-pages skips the replaced lesson's ring files with a warning, and `make-teasers.mjs --check` fails.
- `site/scripts/make-teasers.mjs` makes them from `deploy/web-videos/<stem>-720p.mp4` (never `site/media/videos/*-720p.mp4`, which are stale), idempotent through `site/media/teasers/teasers.json`; `--check` fails when a published lesson has none. `deploy-pages.mjs` copies `teasers` and `covers` like posters.
- Videos published later from the admin dashboard fall back to their poster with no teaser until the worker learns to make one (follow-up).

## 6. Pages

- **Home:** hero (ring behind; the headline in large horizontal type; the existing CTA logic, Up next, review and streak chips), units (the text on the left with every unit's lessons as rows, the covers as an array on the right where the active lesson's cover opens), browse (no text: the ring of every cover in its unit groups, the one place a cover opens on hover or tap), Keep going (returning visitors), Tests and exam (rows), How Tangent works (two columns), quotes (hidden until approved), account strip, footer.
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
