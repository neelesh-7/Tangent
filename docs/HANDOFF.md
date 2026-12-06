# Tangent: project handoff

I wrote this on Nov 14 2026, early morning EST. It draws on four sources:
- the full Nov 4 to 6 build conversation;
- read-only checks of the repo, the live site, GitHub Pages and DNS;
- the Drive folders (re-checked Nov 14: nothing new since Nov 6);
- the Drive zips then in Downloads (gone by Dec 1, 15.3).

The owner asked for it so a new session can carry on without asking him anything. It belongs at `docs/HANDOFF.md` in the repo.

**If this file and an older doc or memory note disagree, this file wins.** Section 14 lists the stale docs. The auto-loaded memory notes were rewritten on Nov 14 to match this file (including the safe publish command).

---

## 0. The state in one screen

| What | State |
|---|---|
| Live site | https://stayonthetangent.ca. **Dec 1: player and timed-test fixes live** (owner: "Yes, fix them here"; site `2d65945`, then `123a7c0` and `ddd525e` for what the checks found, Pages `2a7ac4d`; checked on a local production build by 11 verifiers in three rounds, then on live by 3 checkers: phones 320 to 820 by touch, desktop mouse and keyboard in light and dark, and a unit test hidden 97 s that credited only its on-screen time; every check browser now runs with `--mute-audio`, as the owner heard the videos during checks): on touch screens a tap on the player's speed, captions or settings no longer hides the control bar while the video plays (the bar stays up while a menu is open, and a tap on the picture with a menu open only closes it); before the first play a tap on the length pill plays instead of seeking to the middle; paused mid-video, a tap anywhere on the big Play plays on a touch screen (the bar's seek target reached over it, at 360 px and below even its middle); the saved volume and mute apply on every load, and unmuting from a saved 0 saves 0.5; a timed test counts a question's time only while it is on screen, capped at 30 min like practice, so a test left running no longer adds its whole limit to "Minutes practicing"; on a phone, starting the video by touch when its control bar is under the tab bar or the header scrolls just enough to show the whole player (`revealOnPlay.ts`), and a notes jump on a phone held sideways lines up the player's bottom. Leftovers, none caused by the fixes: with a mouse in a phone-narrow window the lower half of the paused big Play is still under the seek bar (the tap box is touch-only, as the hover scale would sink it); with a menu open, a tap on the few px of the pill or paused Play that lie over the seek bar outside the menu can still seek (390-414 px); taps near a callout card or caption text go to them instead of showing the bar; a long notes "Watch this part" jump on a 768 px touch screen can stop part-way (a scroll refresh interrupts the smooth scroll) and leave the player off screen, and at 375 px the top 70-120 px of the picture under the header; attempts saved before the fix keep their inflated time. **Dec 1 also:** "Contact us" opens admin@limends.com (`3ac26be`), and the home quote, rewritten twice at his request, was approved and is live (`0981448`, Pages `4a6aad7`): "Every student should understand the idea first and see why an answer went wrong. Free, in the order school teaches it." Before it, **Nov 30: the redesign is live** (owner: "release it"; Pages deploy `0c48df2` from `3785bb8`, then `97f7077` from `07f140d`, `aa8f7ca` from `05ea1c6` and `9d2df6a` from `ad19bef`): the whole new design of `docs/REDESIGN.md` (the branch `redesign` fast-forwarded into `master`), site only (no server code changed, so the API stays `4f469d0` and no VM backup was needed). Before release: the full suite on `3785bb8` (2,822 tests; the two load-timing tests passed when rerun alone), a trial build (941 MB, under the 990 MB cap, 0 name hits, no draft quote), and a returning visitor's real progress captured on the old live design and loaded into the preview of the same code (nothing lost; the expected differences are in REDESIGN.md). After release, five live checks (58 routes direct-loaded at 1440 light and dark and 1024; phones at 375 and 320; every video, poster, caption, teaser and cover; wording, noindex, domains and API CORS; new and returning visitors), each problem re-checked by a skeptic. One regression found and fixed the same day (`07f140d`, completed in `05ea1c6` after a skeptic found the practice-first path, and in `ad19bef` after a second skeptic found a progress reset in another tab removing the block and the next report bringing it back): on a first play "Your progress" appeared above the playing video, or gained a "Video 2% watched" line under "Practice best", and pushed the player down about 100 px or 26 px (on a 375 px phone its controls went under the tab bar); the page now keeps one line per fact it opened with (`lessonFactsShown`), its text updating in place (or the text it opened with while that fact is gone), and what is new shows on the next visit. Checked live on `ad19bef` by my scripts and a third skeptic (375, 320, 768 and 1440, light and dark; first play, practice first, return visits, playing to the end, in-app navigation, and a reset, cleared storage, finished practice or played video in another tab): the block never moves the video. Low leftovers of that trade-off: after a progress reset in another tab mid-visit, the video line shows the percentage the page opened with until the next report (a few seconds), and a "Practice best" line stays until the next visit; a signed-in learner who opens a lesson first on a new device, before the account's progress arrives, sees the block from the next visit. Pre-existing: a reset in another tab while the video plays keeps the seconds played just before it. Also seen, not caused by the release fix: on a 375 px phone some lessons open with the player's control bar under the bottom tab bar until the learner scrolls (the Play button in the middle of the video is visible). Pre-existing bugs the checks confirmed, unchanged by the release: on touch screens a tap on the player's speed or captions button while the video plays hides the controls, so the speed cannot be changed while playing; on phones up to about 390 px a tap on the length pill of a video that has not started seeks to the middle instead of playing; the saved volume is applied only on some loads; a timed test left running is credited its whole time limit as practice time. The preview (https://preview.stayonthetangent.ca, `7e4075a`) stays for the next unreleased work. One test visit was counted in the live usage numbers on Nov 30 (a headless browser the site did not recognise as automated; the check helper now launches Chrome with `--enable-automation` and blocks the API). Before it, **Nov 28: the former partner's name removed, no contact address** (Pages deploy `fb74a94` from `f26a359`; owner: "remove his name from everything and just put mine", and "It's his, remove the link" for the contact address): captions and transcripts no longer name him, the two moments where his name is spoken (Power Rule about 0:05, First Principles about 0:23) are silenced in the published videos (picture untouched; originals kept outside the repo), "Contact us" and the Privacy Questions line are hidden (`CONTACT.email` null), and the disclaimer no longer starts "Independent project.". Checked live: 0 mentions in all 14 caption files and 82 JS chunks, the muted video files served, the Privacy page and footer without a contact link. Before it, **Nov 26 (evening): "practice" everywhere** (Pages deploy `5e86188` from `b0217da`; owner request "make sure that everywhere in the site its spelled practice not practise", then "also change it on the live site"): every button, title, note and page title uses "practice" for the verb too ("Practice again", "Practice my mistakes", "Keep practicing", "you've already practiced", "Now practice it"); `site/src/spelling.test.ts` fails on the s spelling anywhere in the site's source, server, scripts, docs, captions or HTML. Checked live: 0 old spellings in 83 JS chunks and in every page state read at 1440 light and 375 dark (practice set finished, review, unit test results, progress tabs, end card, skill sheets). Before it, **Nov 26 (early morning): checked controls readable in dark mode on the student pages** (Pages deploy `719637b` from `0a9a1c5`, after `9e749dd` from `96f194e`; owner request "Yes, fix it"; 11.2 #8): the Notes quick-check radios (and any native checkbox, radio or progress bar), the on/off switches in Settings and the transcript, the picked multiple-choice letter in practice and tests, the chosen Settings option and the math keyboard's chosen tab use brand-400 in dark mode instead of brand-600 (about 2.5:1); light mode is unchanged. Before it, **Nov 25 (evening): the dashboard leftovers** (Pages deploy `8b47eeb` from `3434537`, owner request "Yes, fix them"; 11.2 #8): status dots and dark-theme checkboxes with enough contrast, a phone layout for the Jobs list, the session-ended card inert under the phone sidebar, and a sign-out clears the "Uploaded" notice. Before it, **Nov 25: dashboard fixes from the browser check** (Pages deploy `616b9b1` from `bdff3c8`, owner request; 11.2 #8): chart axis labels and tooltips sized to each chart, the Analytics tab strip shows the current tab on phones, any site Sign out asks and pauses a running upload, a session that ends mid-use keeps the dashboard (and unsaved edits) under a sign-in prompt, and job pages fit at 320 px. Before it, **Nov 19: the admin dashboard moved onto the site and got a collapsible sidebar** (Pages deploy `064c560` from `b3b1401`, owner requests of Nov 17; see 5.8): https://stayonthetangent.ca/admin is a full-screen dashboard in the site's colours, fonts, mark and light/dark theme, with a sidebar (Dashboard, Jobs, New lesson, Replace a video, Analytics, View site, Hide), a Dashboard home of this week's real figures, and "Admin dashboard" in an admin's account menu. Before it, **Nov 17: Delete account went live** (Pages deploy `308b28e` from `854edad`: a button on the Account page, owner request). Before it the same day: **anonymous counts and the Privacy page** (deploy `e42bcb4` from `ec31597`, 2.3 #5): the site counts usage with no cookie or ID, a footer link opens `/privacy`, and Settings has the "Anonymous counts" switch. Nov 16-17: the Phase A-C code (deploy `a2efd03` from `c332ac6`); Nov 16: optional accounts (deploy `4fc55ee` from `9c94dbc`). Earlier Nov 15-16 publishes: e and ln (`6eb075e`), the typing fix (`0776bee`), the screen-reader, timestamp, play-button and Units-label fixes (`2b0c2c1`) and two follow-ups (`fa933ab`). Each was checked live. |
| API host | https://api.stayonthetangent.ca (accounts, progress sync, usage counts and the admin API; since Nov 19 its old dashboard address `/admin` answers 302 to https://stayonthetangent.ca/admin, see 5.8) and https://media.stayonthetangent.ca (videos of new lessons, dashboard or hand-built, and replaced videos; 7.5), on one free Oracle Cloud VM (5.8, 7.6). Running `4f469d0` since the night of Nov 26: its unit's `CORS_ORIGINS` also lists https://preview.stayonthetangent.ca, the review copy of the unreleased redesign (owner request: the preview "use the live server", so its sign-in, synced progress and admin dashboard use the real accounts; it sends no usage counts). The unit was installed by hand (`install` of `ops/oracle-vm/tangent.service`, `daemon-reload`, restart) after a backup, instead of `--setup`, which would also rewrite the Caddyfile and drop the preview's `import /etc/caddy/preview.caddy` (rerun `site/scripts/publish-preview.sh` after any `--setup`). Before it `3434537` since the evening of Nov 25 (`96f194e` changed no server code, so it was not redeployed for that release; the only server change in `3434537`: the dashboard build it serves itself at `/admin` in local dev sends its own CSP; production still redirects; no unit change, so no `--setup`). Before it `bdff3c8` (Nov 25: cancelling an upload during its final check answers 409 `upload_busy`), and `b3b1401` (Nov 19), with the unit's `ADMIN_SITE_URL` installed by `deploy.sh --setup` (before it, `854edad` from Nov 17 added `POST /api/auth/delete-account`). Deploy with `bash site/ops/oracle-vm/deploy.sh` (`--setup` when a unit file changes). |
| Repo | `C:\Users\neele\Downloads\HighschoolVids`. Branch `master`, tracking `origin/main` on the **private** GitHub repo `neelesh-7/Tangent` (pushed after each step). Push with `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin master:main`. Nov 16-17 (the owner's CV brief, worked on the branch `live-accounts-and-admin`, fast-forwarded into master): `d398027` (env files ignored, plain Pages deploy messages), `7298e10` (Phase A, accounts through a separate API host), `bf52faa` (Phase B, committed SymPy checks), `9c94dbc` (the Oracle VM kit), `d2205c2`, `0bcb61e`, `efa2921` (Phase C: upload and worker API, dashboard, pipeline), `e41bd7d` (`admin-relist.ts`), `eb26d06` and later (fixes from the end-to-end test and its review). Nov 17-19: `4487cff` (the dashboard on the main site, in the account menu) and `b3b1401` (the sidebar dashboard). Nov 25: `bdff3c8` (fixes from the dashboard browser check) and `3434537` (its leftovers). Nov 26: `96f194e` and `0a9a1c5` (student-page controls in dark mode), then `b0217da` ("practice" everywhere), `6473625` (the notes tests allow "practiced") and `4f469d0` (the API accepts the preview). The redesign was worked on the branch `redesign` and fast-forwarded into `master` on Nov 30 (`3785bb8`, released; then `07f140d`); the branch is kept, and https://preview.stayonthetangent.ca (updated with `site/scripts/publish-preview.sh`) stays for later unreleased work. **Nov 30: the history was rewritten** (owner: "do it"): the former partner's name, both of his GitHub usernames and both of his email addresses were replaced in every file and commit message of `master`, `redesign` and `live-accounts-and-admin` with `git filter-repo --replace-text/--replace-message --refs ... ^df50606` (the signed GitHub "Initial commit" `df50606` and the remote branch `neelesh` were left as they were; neither contained them). `main` was force-pushed with a lease (`8fbeb18` became `3ac3f34`). Checked: every object in the local repo and in a fresh mirror clone of GitHub has 0 matches; the tip trees are byte-identical to before. **Every commit id changed:** this file now uses the new ids; older notes, the VM's release folders (`/opt/tangent/releases/<old id>`) and older Pages deploy messages still carry the old ones, mapped in `docs/commit-ids-before-2026-11-30.txt`. A backup of the old history is kept outside the repo (`…/redesign/tangent-all-before-rewrite.bundle`, 29 MB) until the owner is happy; it still contains the name, so delete it then. GitHub may keep the old commits cached until its garbage collection (GitHub Support can purge them), and clones made before Nov 28 cannot be recalled. The public Pages repo's history was replaced on Nov 28 by one commit (`0185c12`). |
| Tests | On `master` `ddd525e` (Dec 1, the player and timed-test fixes): tsc clean, no lint warnings, 160 files, 2,878 tests (new: `playerIdle`, `revealOnPlay`, `volumePrefs`, `timeOnScreen`, and the length pill and paused Play in `playerLayout`). Before, on `ad19bef` (Nov 30, the released redesign plus its fixes): tsc clean, no lint warnings, 156 files, 2,830 tests (`stageCollide.test.ts`, about 135 s alone, and the quotient-rule skills test, about 120 s, can run over their limits when the whole suite loads the machine: rerun them alone with a long `--testTimeout`, as on `3785bb8`, `05ea1c6` and `ad19bef`, where both passed). Before it, on `redesign` (Nov 30, before the rewrite as `2178e08`, now `7e4075a`): tsc clean, no lint warnings, 155 files, 2,822 tests. On `master`: the full suite passed on `4f469d0` (tsc clean, no lint warnings, 99 files, 2,047 tests); the pipeline tests (189) last passed on `854edad`. Run `bash site/scripts/check-committed.sh` (with `REF=<commit>`) in the background; keep the laptop awake, or timed tests fail when it sleeps. |
| Published | 3 units, 14 lessons, 69 skills, about 117.5 min of video, one timed test per unit (45 min each) and one timed practice exam (135 min). |
| Last owner request | Dec 1, his answers to the Nov 30 questions: the contact email admin@limends.com (live); the quote, "for the quote dont be like i made tangent, be like what goal its supposed to accomplish", then "make it shorter", then "yea thats good put it on the website" (live, `QUOTES_APPROVED` true); "yes" to deleting the two backup bundles of the old history (deleted); and "Yes, fix them here" for the pre-existing bugs the checks confirmed (live, Live site row). He also said "pause everything for a sec" mid-way (all jobs stopped and cleaned up, then resumed on his word). Before it, Nov 30: "release it" (the redesign to stayonthetangent.ca). Done and checked live (Live site row): `3785bb8`, then the fixes `07f140d`, `05ea1c6` and `ad19bef` for the one regression the live check found. His open questions then (the quote, a contact address, the backups, the pre-existing bugs) were all answered Dec 1. Before it, Nov 29-30: finish everything on his checklist (`…/redesign/handoff/owner-checklist.md`, A-G) "to perfection", then the history rewrite. Done: every item audited with skeptic verifiers and fixed on `redesign` (`63ffaf0`, `7e4075a`; see `docs/REDESIGN.md`), the preview republished from it and checked live (0 name hits in 88 chunks and 15 captions), the local masters of the two muted videos muted too, ignored local files cleaned of the name, and the history rewritten (Repo row). Still his call: releasing the redesign to stayonthetangent.ca, approving the draft home quote (signed "Neelesh"), and a new contact address. Before it, Nov 26 (evening), while reviewing the redesign preview: "make sure that everywhere in the site its spelled practice not practise" and "also change it on the live site" (live, `b0217da`); show sign-in and the admin on the preview with "Use the live server" (live API `4f469d0`); and redesign feedback on the preview (one 3D cover per published video grouped by unit, smoother hover and section transitions, the units section as text left and covers right, remove the home graph, smaller unit titles), in progress on `redesign`. Before it, Nov 25 (late evening): "Yes, fix it", the faint checked checkboxes and radios on student pages in dark mode (11.2 #8). Done and live early Nov 26 (`96f194e`, then `0a9a1c5` for what a review found it missed; Pages `719637b`). Next, the same morning: the owner asked for a full redesign in the style of https://imdday.ch/ (in progress on a branch; see `docs/REDESIGN.md`). Before it, Nov 25 (evening): "Yes, fix them", the check's six low leftovers (11.2 #8). Done and live the same evening (`3434537`). Before it, Nov 25: finish the dashboard browser check (11.2 #8), fix what it finds, release. Done and live the same day (`bdff3c8`). Before that, Nov 17, two requests, both live Nov 19 (`4487cff`, `b3b1401`): run the admin dashboard on the main site, reached from an admin's account menu, and "make the admin dashboard look like this, but with the color theme/fonts/etc of the current site" (a dashboard with a collapsible sidebar; built with the site's own icons and tokens, no new dependencies, real figures only). Before that, Nov 17: "let the admin reupload the current videos that are up as well, and show analytics for every single thing" (visitors, videos watched per unit and lesson, how far into practice and unit tests, accounts, and more). Built and live Nov 17 (`4f59446` to `ec31597`; docs/REUPLOAD.md, docs/ANALYTICS.md). Before that, Nov 16: the CV brief, "Find a free option" and "Yes, use Oracle". |
| Biggest new finding | **Dec 5: browser simulations found 60 real problems, and a fix round fixed all 60 (Dec 5-6, committed as `6074cbe`, not released yet).** Twenty-five simulations (students on phones and desktops, keyboard and screen-reader use, two synced browsers, printing, an admin, the API) ran on a local copy of `64c56f9`, and twenty of them reported something. Of 75 reports, skeptics confirmed 60 (1 high: a log base typed the way the answer box sends it, `\log_54x`, was read as base 54; 19 medium; 40 low) and judged 15 not bugs. Thirteen areas were fixed, each with tests that fail on the old code, then reviewed, and seven follow-ups closed what the reviews left (11.2, "Done Dec 5-6"). **Dec 6:** browser checks of `6074cbe` on a local production build (206 checks, and a sweep of every route: 168 routes at four widths in light and two in dark, 1,008 page loads) found 30 problems, all low or medium, and a rate-limit simulation found two high ones (wrong sign-ins and sign-ups sent at the same time passed their limits). A second round fixed them (11.2, "Done Dec 6", committed as `1aa0fe1`, not released yet). Browser checks of a local production build of `1aa0fe1` (Dec 6) passed but for the problems a second Dec 6 round fixed (11.2, "Done Dec 6, after the browser re-check of `1aa0fe1`", in the working tree, not released yet); that round is checked by tests and reviewers, not yet on a build of its own. Before it: both Nov 17 features passed full local end-to-end runs (analytics from site events to every dashboard tab, and a Quotient Rule video replacement through re-timing to a dry-run publish). Still not done live: the first real replacement, and the first real dashboard lesson (both need a recording uploaded and approved by the owner, with the worker running on the laptop in `WORKER_PUBLISH=live`). |
| Constraints | GitHub Pages: about 941 MB published of the 1 GB limit (7.4), so every new lesson, built by hand or made through the dashboard, puts its video on the media host instead (7.5); `deploy-pages.mjs` refuses a site over 990,000,000 bytes. The VM has 1 GB of memory (plus 2 GB swap) and 96 GB of disk. Oracle may reclaim an idle Always Free VM (7.6). |

---

## 1. What Tangent is and who is involved

Tangent is a free learning site for Ontario Grade 12 Calculus & Vectors, modelled on Khan Academy. The calculus half comes first and vectors later. The owner's founding brief (Nov 4) asked for three things: work like khanacademy.org, be as straight to the point as jensenmath.ca, and need no sign-up.

- Every lesson has:
  - an edited whiteboard video;
  - about 20 minutes of practice with instant feedback that explains why an answer is wrong, solved the video's way;
  - lesson notes and printables.
- Each unit has a timed unit test, and the course has one timed practice exam.
- Progress saves in the browser.
- Review is personalised from each learner's mistakes, and skills earn Khan-style mastery levels.

All of it was built between Nov 4 and Nov 6 2026. "Tangent" began as a placeholder name and stuck; the domain is stayonthetangent.ca.

### People

| Who | Role | Notes |
|---|---|---|
| Owner: Neelesh Sirdana (GitHub `neelesh-7`) | Product owner, university engineering student | Sends short messages, often numbered annotated screenshots, and decides everything. He passes requests on to the teacher. He wants university engineering courses eventually, but nothing about them may appear on the site now. |
| The teacher | Teaches in the videos; the owner calls him "my friend". Not a partner (owner, Nov 28: "its just me"), so the owner alone decides | **Name:** never write it anywhere (owner, Nov 28). He said it aloud in the Power Rule intro (about 0:05) and Whisper heard it in First Principles (about 0:24); since Nov 28 the captions leave it out and the published audio is silenced there (originals kept outside the repo). **Access:** his GitHub accounts' write access, the GitHub branch named after him, his admin listing on the live server and the footer contact address (his) were removed on Nov 28 at the owner's request. **Job:** the owner never stated it. An early brief (Nov 4) called him "a university student". The site never mentions his job; keep it that way. **Filming:** whiteboard videos on an iPhone 16 in a classroom. Each opens with an Islamic greeting ("Bismillah, alhamdulillah ...") and then "Hello calculus students". **Habits:** says "lawn" for ln; frequent verbal slips (for example "power rule" for the product rule, "metres squared" for m³); often blocks the board. **His method is the authority for every solution.** |
| "My friend" who got the first preview | Unclear | The owner said "deploy it so my friend can see it" (Nov 5). He also calls the teacher "my friend" in the founding brief, so this is probably the teacher, but it was never confirmed. That person has the old `neelesh-7.github.io` link, which now 301-redirects to the domain. The founding brief also mentions a friend in electrical engineering. |
| Other Drive owners | Own class materials shared with the owner | The course Drive unit folders belong to `guhaniyer05@gmail.com`. The tests folder (titled "CALC" in Drive) belongs to `nathanhuang314159314159314159@gmail.com`. These are students' filled-in handouts and marked tests, not teacher keys. |

### Accounts and services

Never type passwords and never sign in for the owner.

| Service | Account / handle | Notes |
|---|---|---|
| GitHub CLI `gh` | `neelesh-7` (keyring; scopes gist, read:org, repo, workflow) | Used for deploy pushes and the Pages API. Deploy commits are authored `neelesh-7 <77465288+neelesh-7@users.noreply.github.com>`. |
| GitHub Pages repo | `github.com/neelesh-7/neelesh-7.github.io` (public, branch `main`) | Holds only the built site and media, never source. About 738 MiB on GitHub (`size` 755,463 KB on Dec 1; 7.4). Its description still reads "Tangent: free Grade 12 Calculus & Vectors (MCV4U) video lessons and practice (preview build)" (optional cleanup, 11.2). |
| Domain and DNS | Cloudflare account "Neeleshsirdana28@gmail.com's Account" (id `27b4faa244f1590d70b8e7b4dabdc644`), zone `stayonthetangent.ca` | **Nameservers:** `leonidas.ns.cloudflare.com` and `teresa.ns.cloudflare.com`. **Don't touch** the unrelated domain on the same account, `mynutribox.ca`. **DNS page:** `https://dash.cloudflare.com/27b4faa244f1590d70b8e7b4dabdc644/stayonthetangent.ca/dns/records`. |
| Google Drive | Owner's Google account `neeleshsirdana28@gmail.com` | The teacher's and the classmates' folders are shared with it. Drive is reached through the Google Drive connector (`mcp__8ef9a84f-b5f5-4d8b-909d-2ad6665032f8__*`): `search_files` with `parentId = '<id>'`, plus `get_file_metadata`. Downloads are capped at 10 MB, so **the owner downloads video zips himself.** |
| Git identity for commits | Author name `Tangent`. **The owner's rule** (his message of Nov 15 evening EST, before the Nov 16 brief: commit only finished work, as author Tangent, with the Co-Authored-By line; Nov 19 and again Nov 25: the subject of a requested change ends "(owner request)") | **Command:** `git -c user.name="Tangent" commit ...`. The repo has no local user setting and the global `~/.gitconfig` name is the owner's own, so a commit made without `-c user.name="Tangent"` gets the wrong author: always pass it. **Email so far:** taken from the harness's reported user email, which changed during the conversation. The first 10 commits used `avyuktmohan15@gmail.com` (don't use it again), the next 25 `neeleshsirdana1@gmail.com`, and HEAD `cce586f` used the global `~/.gitconfig` address `neeleshsirdana28@gmail.com` (the repo has no local user setting). Either of the last two is fine; the simplest is to let the global email apply. |
| Footer contact | admin@limends.com since Dec 1 (`3ac26be`, the owner's answer): "Contact us" in the footer and the Privacy page's Questions line ("Questions about any of this? Contact us.") both open it (`site/src/config.ts` `CONTACT.email`). The address given on Nov 5 belonged to the former partner and was removed on Nov 28. | Change it only in `CONTACT.email`; `null` hides both links. |
| Railway CLI | Installed, login expired | Not used. |
| Khan Academy | The owner's logged-in account | Explored once, read-only, on Nov 4 for feature parity. Never answer, start or change anything there. |
| Chrome extension | The owner's real Chrome | **Its connection comes and goes:**<br>• Nov 4 12:47 EST: wouldn't connect.<br>• Nov 4 16:49 EST: connected, used for the Khan, 3Blue1Brown and Jensen exploration.<br>• Nov 5: not connected.<br>• Nov 6 00:21 EST: no browser found.<br>• Nov 6 00:23 EST: reconnected for Cloudflare DNS.<br>Check `list_connected_browsers` every time and never assume it is there. |
| Built-in browser pane | Not signed into Google | Use it for checking live pages. Never sign in. |

---

## 2. The owner's rules and preferences (current versions)

### 2.1 Content and teaching

1. **The teacher's video is the authority.** Practice steps, worked solutions, hints, feedback and notes follow his steps, order, notation and layout (Leibniz where he uses it; related rates in his four steps). If a handout or the research suggests another method, the video wins.
   - History: founding brief ("the way he solves it is how you should solve it"), restated Nov 4 ("make sure that it follows the way the video is teaching it").
   - Example: Ontario Ministry material prefers the product rule over the quotient rule; we keep the video's quotient rule.
2. **Worksheet-similar, never copied.**
   - Practice matches the class handouts and tests: same problem types, part structure, function families, number sizes, answer forms and wording ("Differentiate ...", "Determine dy/dx ...").
   - Generators reject the handouts' own functions and the teacher's board examples (the `isWorksheet*` and `isListed*` filters).
   - History: Nov 5 20:28 EST, "UPDATE ALL THE VIDEOS, ANALYZE THE WORKSHEETS AND MAKE THE PROBLEMS SIMILAR". This is also his standing instruction to turn every new video into a lesson.
3. **Only practice what the video teaches.** Generators for types the video doesn't teach stay in `heldBackSkills` (or unwritten) until a video covers them. Nothing asks a held-back skill: not practice, not the unit tests or the exam, and not review (`src/engine/heldBack.ts`, used by `session.ts`); old answers on one stay in the learner's history. Held back now (4.1): the three tangent-slope skills; in Two Cars the sliding ladder (a constant length and a negative rate); in the balloon lesson circles and squares, spheres' and cubes' volume and the other direction (finding dr/dt from a given rate), as `circle-square-area` and `sphere-cube-volume`.
4. **Wait for the video.** No practice, notes or tests for a lesson until its video exists. Unrecorded lessons stay `soon(...)` in `course.ts` and are not shown. History: Nov 4, "no wait till the video's avalible".
5. **Use the footage we have.** Edit for a professional, straight-to-the-point result.
   - Cut walking, dead air, fumbles, retakes and plugs for videos not on the site.
   - Cover board and verbal slips with on-screen correction pop-ups ("callouts") instead of dropping teaching.
   - The teacher may re-record later.
6. **Answer keys are computed and SymPy-checked, never taken from the scans.** The class materials contain about 30 slips, and teachers accepted some wrong finals.
7. **Class materials stay private.** They are paraphrased, never copied verbatim, and never published. `docs/curriculum/raw/` and `docs/research/img/` are gitignored.
8. **Course order follows the class's own course Drive** (Units 1, 2, 3, 4, 5, 5.5, then vectors 6 to 9), not a textbook. The owner's focus is Units 1 to 5.

### 2.2 Assessments

1. **Lesson practice is about 20 minutes** with instant feedback: what is wrong, why, and the full correct solution in the video's method.
2. **No lesson quizzes anywhere.** The founding brief wanted a timed quiz per lesson. On Nov 4 19:56 EST he said "remove the lesson quizzes". `/quiz/...` now redirects to practice.
3. **One unit test per unit, target about 30 min; one course exam, target about 1 h 30 min, one sitting, no pause.**
   - Owner, Nov 4 19:50 EST: "20mins for each lesson, 30min test for each unit, and a 1hr 30mins exam for each course (time may vary because just make sure that every kind of question taught shows up, so it may be more or less wtv)".
   - Minutes earlier he rejected a 3-hour pausable exam ("3 hours??? i told you 20mins").
4. **Coverage beats the clock.** Every skill (kind of question) taught appears at least once, so tests can run long.
   - **Current lengths (4.2):** Unit 1 test 45 min, Unit 2 test 40 min, Unit 3 test 45 min, exam 130 min, in the code since `64c56f9` (not released yet). The live site (`ddd525e`) still has 45 min for every unit test and 135 min for the exam (section 0, Published).
   - **Test-suite ceilings (development guards, not owner rules):** `assessments.test.ts` caps every unit test at 60 min and the exam at 150 min (since `70298c8`, 4.2); the exam check's comment says the ceiling "still flags the point to ask him again".
   - **Told, then settled:** on Nov 6 the owner was told about the 45-min tests and the 110-min exam; on Nov 15 he said "Yes, publish" to keeping full coverage (decision 11.1 #1).
5. **Tests look like Ontario tests.** They have K/U, APP, TH and COM sections, [marks] per item and Level R/1-4 results. There is no feedback until the test is handed in.

### 2.3 Sign-up, accounts and privacy

1. **No sign-up wall.** Everything works without an account, and progress saves in the browser (localStorage).
2. **The optional account is username + password only:** no email, no confirmation, no 2FA, no emails ever.
   - It is built (Express + SQLite server) and **live since Nov 16**: the static site signs in and syncs progress through the API host (5.8). "Report a mistake" is still off on the live site: the Nov 16 brief kept it off, because it changes what students see (3, "What was removed").
   - On Nov 5 the owner chose GitHub Pages knowing it had no server, so no accounts; the Nov 16 CV brief brought them back through the API host.
   - **Accounts can now be deleted by their owner from the site (owner request, Nov 17).** With the password typed again, `POST /api/auth/delete-account` removes the account at once, with its sessions on every device, its synced progress and its account facts, and frees the username; reports and uploads it made stay, with no user. An account on `ADMIN_USERNAMES` is refused (`409 admin_account`) until its name comes off the list. The nightly backups roll it off within 14 days (`site/server/README.md`).
3. **No teacher or class tools.** "Teach" in the founding brief was ambiguous; on Nov 4 he said of a teacher class view: "i dont think we need this".
4. **Never put personal data in URLs, and never enter credentials.**
5. **Anonymous counts and the Privacy page (owner request, Nov 17).** The owner asked for analytics on "every single" thing, starting with how many people are on the site. They are built as anonymous counts (`docs/ANALYTICS.md`):
   - **No identifiers:** no cookie, no ID, no name, username, answers or notes, and the server never stores an IP address. "Unique" means unique browsers, remembered with once-only marks in the browser's own storage.
   - **Opting out:** nothing is sent under Global Privacy Control, Do Not Track or the Settings switch ("Anonymous counts").
   - **Accounts:** saved progress is counted in site-wide totals without the username; admins' own accounts are left out.
   - **The dashboard shows totals,** never names, usernames or a list of people, as the Privacy page says. Score, level and mastery spreads from fewer than 5 are hidden: when any group in a spread has fewer than 5, the server hides the whole spread before anything is sent, for anonymous counts and account holders alike. The series route refuses score and mastery metrics, and account ids are checked and capped (`docs/ANALYTICS.md` sections 2 and 7).
   - **The Privacy page** (`/privacy`, linked in the footer) says what is kept, where and for how long. It ships in the same release as the counting; change both in the same commit.

### 2.4 Look, wording and layout

1. **Keep the original rich design, and don't remove features or sections without asking.**
   - **Background:** on Nov 5 (14:39 and 14:41 EST) the owner himself asked to make the homepage "much much simpler like" 3blue1brown.com. His words: "make the whole site more simplier, its wayyyyy to complicated and idk where im going and where im at".
   - **What happened:** A stripped-down redesign was built (`4c2010f`). He rejected it on Nov 5 22:57 EST ("go back to the old design this is too too simple"), and it was reverted in `45e8009`.
   - **The underlying need** is clear navigation (where am I, what's next), not less content.
   - **Rule:** confirm the scope of any big layout change before building it.
2. **"Simplify" means straight to the point, not less information** (Nov 5: "simplify as in like straight to the point not liek simplify the information, theres js too much useless info"). Keep teaching depth and trim only obvious filler copy. Ask before removing a section.
3. **Only published content.** The only "coming soon" anywhere is one line: "Coming soon: Vectors". Never list upcoming units, lessons or other courses (no university or other high-school courses). History: Nov 5, "only include calculus, nothing that we havent done yet ... Just show the vectors coming soon". This rule is about listing what doesn't exist yet. It doesn't forbid building a second high-school course: once a recording for one exists, build it and show it (Phase E of the Nov 16 brief, 11.1 #15).
4. **No city names and no course codes anywhere a student can see.**
   - This covers titles, meta tags, print footers, captions, word problems and **web addresses** (URLs use slugs, never ids containing "mcv4u").
   - "Ontario" and "Grade 12" are fine. Internal ids and code comments may say mcv4u.
   - History: Nov 6 00:02 EST, "exclude any mention of cities, and any course codes". `course.code` is `''`, and tests ban the words.
5. **No em dashes anywhere a student reads.**
   - Use the punctuation that fits each sentence. Title separators are " · "; empty score cells use an en dash.
   - Code comments may keep em dashes.
   - History: Nov 6 02:41 EST, with the headline request (commit `654bfb8`, 46 edits).
6. **Plain, professional wording that doesn't sound AI-written.** The hero headline is "Learn calculus properly: understand it, then apply it." It comes from the owner's "Learn Proper Calculus: Understand and then Apply".
7. **Spelling:** Canadian, except "practice" everywhere, the verb included ("Practice again", "practiced", "practicing"), never spelled with an s (owner, Nov 26 2026: "make sure that everywhere in the site its spelled practice"; `site/src/spelling.test.ts` checks). No emojis.
8. **Mobile-first:** no sideways scroll at 320 and 375 px, 44 px touch targets, correct dark mode, keyboard accessible. The on-screen math keyboard is the one exception to the 44 px width (decided in the Dec 5-6 fix round, not put to the owner): its keys are 44 px tall, but ten of them across a 320 px phone are about 29 px wide, as on a phone's own keyboard (`math-input.css`; `docs/REDESIGN.md` section 1).
9. **The owner's Nov 6 annotated list stays** (commit `ab43bbe`, 15 screenshots):
   - **Lesson pages:** no summary text, no side cards, no resources box, no Chapters or Corrections tabs; "Up next: Practice" always shows under the video.
   - **Unit page:** the four printables sit on each lesson card; no "Practice a skill" sections.
   - **Site-wide:** no course or courses page (Units instead); no header search and no theme toggle.
   - **Home page:** no hero checklist and no "Ontario Grade 12 · University prep" pill.
   - **Units page:** `/units` was added on Nov 6 02:49 EST ("create a page for this in units just like how it was before for courses").
   - **Image 11 came through as a duplicate** of another screenshot. It was treated as the home page's Courses section, and his later Units-page request matches that reading, so it is settled.

### 2.5 Process

1. **How publishing works (established Nov 5-6).**
   - **Practice so far:** Finished, committed work is published once its checks pass, then the owner is told. He asked for a publish explicitly only 3 times out of 14 deploys:
     - "deploy it so my friend can see it" (`9af02a1`);
     - "make this site live on this domain" (`4fe1baa`);
     - "make it live on the custom domain" (`1a5f6ef`).
   - The other 11 were published without asking, after the message "I'll publish the lessons in batches as each one passes its checks". That includes his last two requests, the headline (`6b3a017`) and the Units page (`e6b8bda`). He never objected.
   - **Keep doing that** for work he asked for, and for small fixes that enforce his own stated rules.
   - **Ask first** for:
     - anything he didn't ask for that changes what students see in a noticeable way;
     - anything waiting on an open decision (The Number e and The Natural Logarithm wait on the test-length decision);
     - big layout changes;
     - anything at account level (DNS, R2, repo settings, a new GitHub repo).
2. **Publish only committed work, from a throwaway worktree of a commit,** never from the working tree. Use `bash site/scripts/publish-committed.sh`.
3. **Keep temporary worktrees and copies out of Downloads.** He asked on Nov 6 why a "-check" folder was there. Use the session scratchpad or mktemp.
4. **Split long recordings by example,** so each 720p copy stays sharp and under 100 MB. Example: related rates became 3 lessons. Making it one lesson instead was offered; he never replied.
5. **Commit messages** are plain English, authored `Tangent`. The subject of a requested change ends "(owner request)" (the owner's rule since Nov 19; some older commits say "(owner)").
6. **Pauses and interruptions happen.**
   - He has turned the laptop off mid-job ("sorry i turned my laptop off cause I was walking, continue from where you left off").
   - He has said "pause everything for one sec". The running workflow was stopped with TaskStop and checked for leftover processes. On "continue from where you left off" it resumed the workflow with `resumeFromRunId`, and finished agents replayed from cache.
   - Design long jobs to be resumable. Treat "pause" as "stop all background jobs".

### 2.6 Rule history (where a rule reversed)

| Topic | Path to the current rule |
|---|---|
| Lesson quiz | Founding brief: timed 20-min quiz per lesson. Removed Nov 4 (`e1b34f3`). |
| Test lengths | "3 hours??? i told you 20mins" was first read as "everything 20 min". The owner then gave a 30-min unit test and a 90-min exam, with coverage first. Unit 1 was trimmed to 30 min by holding back f′(a) skills (`06076d3`). It grew to 45 min with product and chain rule (`7a48b81`, which added the coverage rule and the Unit 1 60-min check). Exam 110 min (`6f27f51`, 120-min check). |
| Design | Original rich design (Nov 4-5). Owner asked for a 3Blue1Brown-style simplification and it was built (`4c2010f`, Nov 5 15:46). He rejected it; restored in `45e8009` (Nov 5 23:11). Then: How it works removed (`02576c4`), the owner's list (`ab43bbe`), new headline and no em dashes (`654bfb8`), Units page (`004b8d7`). |
| Units navigation | `ab43bbe` sent the Units link to the home page's `#units`. `004b8d7` made it a page: the header, breadcrumbs, `/courses` and `/course/calculus-and-vectors` all go to `/units`. The memory note still says `#units`. |
| Region | Founding brief: "Peel/GTA" flavour. The class Drive order is still followed, but no city may be named (Nov 6). The project memory note still says "Peel/GTA". |
| Courses shown | Placeholder upcoming courses (MHF4U, MDM4U, MCR3U, university courses) were removed on Nov 5. Only "Coming soon: Vectors" remains. |
| Accounts | Server-backed optional account built Nov 4. The static live site had none (Nov 5 hosting choice). Live since Nov 16 through the API host (the CV brief). |
| Analytics | PARITY_PLAN skipped analytics, since they would need a banner. Nov 17: the owner asked for analytics, built as anonymous counts with no cookie or ID (so no banner), a Privacy page and a Settings switch (2.3 #5). |
| Publishing | Owner-requested deploys at first, then publishing each checked batch and telling him (2.5 #1). |
| Teacher name | Captions misspelled the teacher's name. Owner, Nov 5, gave the right spelling, and `render.py` fixed it automatically. Nov 28: the owner asked for the name to be removed everywhere ("its just me"); the captions no longer name him and `render.py` has no name fix. |

---

## 3. The live site, page by page (as of `004b8d7`)

Since the Nov 30 redesign, how each page looks is in `docs/REDESIGN.md` section 6; this section keeps each page's route and behaviour. The Dec 5-6 fix round and the two Dec 6 rounds after it (11.2) are written in below; they go live with the next release (section 0 records it).

**Header (desktop):** Tangent logo, Units, My progress, Review, the account menu ("Save progress" signed out, the username chip signed in, wherever accounts are on: the live site since Nov 16) and a pill (Start learning / Continue). The chip's accessible name is "username, sync status" (`chipName` in `components/account/copy.ts`).

**Mobile tab bar:** Home, Units, Review, Progress. It is hidden on practice, test and exam pages (`FEATURES.focusModeRoutes`).

**Footer:**
- Logo, ABOUT_LINE and REGION_LINE ("Built for Ontario high-school students").
- Learn: each unit, Review my mistakes, My progress.
- You: "Save progress across devices" (wherever accounts are on), Settings, Privacy, "Report a mistake" (server build only), Contact us.
- Coming soon: Vectors.
- "© 2026 Tangent · Free for every student." plus a disclaimer.

| Page | Route | What is on it |
|---|---|---|
| Home | `/` | **Hero:**<br>• Headline "Learn calculus properly: understand it, then apply it." with a marker highlight on the second half.<br>• Sub-copy: "Free, with no sign-up. Short video lessons, practice that shows you why an answer is wrong, then timed unit tests and a practice exam, all in the order your school teaches them."<br>• The review-due pill and the weekly streak (no tangent-line plot since the redesign; the 3D ring of lesson covers is behind the page).<br>**Hero buttons depend on the visitor** (`HomeHero.tsx`):<br>• A brand-new visitor sees only "Start learning", which opens the Unit 1 page.<br>• A visitor with an Up next step sees the Up next card plus "All units" (secondary).<br>• A returning visitor with no step sees "All units" and "My progress".<br>**Below the hero** (`HomePage.tsx`; the look in `docs/REDESIGN.md` section 6):<br>• The Units section (`UnitsOverview`): the curriculum note with strands A/B/C, each unit with its published lessons as rows, and "Coming soon: Vectors"; the covers as an array beside it.<br>• Browse (the ring of every cover; the one place a cover opens on hover or tap).<br>• Keep going, for returning visitors: the "Practice Calculus Final Exam" card and "Practice Vectors Final Exam" marked Coming soon (the mastery challenge card went with the challenge, Nov 28).<br>• Tests and exam (rows), How Tangent works, the owner's quote, and the account strip ("Want your progress on your phone too?") wherever accounts are on.<br>The test and exam numbers on the page come from the precomputed facts (5.6), so it plans no test while it renders. |
| Units | `/units` | The same `UnitsOverview` with an h1 ("Built for the Ontario curriculum, in the order your school teaches it."). Title "Units · Tangent". `/courses` and `/course/calculus-and-vectors` redirect here. **Strand labels:** each strand names only its published units, A "Unit 1" and B "Units 2 and 3"; C (the vectors units) has none, so it shows no label (`strandUnits` in `courseHelpers.ts`, done Nov 16, 11.1 #10). The note says lessons "follow your class’s unit order" (Dec 2026: no longer "the class’s"). |
| Unit | `/course/calculus-and-vectors/<unit-slug>` | **Top:** breadcrumb "Units › Unit N"; the eyebrow "Unit N" beside the h1, which is the unit's title alone; the unit's summary, which names only published lessons (Dec 2026, `unitSummaries.test.ts`); then the page's one filled button: the Up next card, or "Start with Lesson N.M" for a new visitor. No skills card or levels since Nov 28.<br>**One row per lesson** (the look in `docs/REDESIGN.md` section 6), each with:<br>• number, title, Extension badge and summary;<br>• a Learn cell (video length, % watched);<br>• a Practice cell (question count, ~20 min, best %, Practice button);<br>• a Resources row: Notes (blank), Notes (filled in), Worksheet and Solutions, each opening in a new tab.<br>**Bottom:** the Unit test row (its numbers from the precomputed facts, 5.6); "Unit resources" (4 unit print packages); previous and next unit links.<br>An old link with the course id, `/course/<course id>/<unit>`, moves to the slug address (Redirects, below). |
| Lesson | `/course/calculus-and-vectors/<unit-slug>/<lesson-slug>` (`?t=<sec>` starts at a moment) | **Top:** breadcrumb "Units › Unit N: Title"; "Lesson N.M" eyebrow and Extension badge; h1; "What you'll learn" ("I can ..." goals; a power typed with a caret, such as xe^(2x), shows raised: `lesson/ContentText.tsx`); "Your progress" (one line per fact the page opened with; no mastery squares since Nov 28).<br>**Video player:** 720p on the live site; callouts over the video; captions, speed, PiP and keyboard shortcuts. Its end card offers Practice, the unit test or next lesson, and Replay. **Captions (Dec 2026)** show only from the first play until the end card, one cue at a time (the newest, `components/video/captions.ts`). On a player under 576 px a cue flows as one balanced paragraph (its own two lines from 576 px), and its black box is drawn around the balanced lines, never left 90% of the player wide (`useCaptionHugsLines` in `CalloutOverlay.tsx`, `huggingWidth` in `captions.ts`, measured after layout); text is 14 px on phones and on a player under 384 px, 13 px with tighter padding on a player under 320 px, so every real cue fits above the control bar from a 288 px player up (`playerLayout.test.ts`). With the controls up on a phone a two- or three-line cue can reach over the lesson's title strip, so a caption gives way (hidden in place) while it would cover the strip, as it does for the paused Play, and is back when the controls hide, the strip goes or a shorter cue fits (`useCaptionCovers`). Chapter titles in the time readout and the seek bar's preview show caret powers raised (`CaretText`; the preview's chapter line is 20 px tall, `leading-5`, so a raised power such as the one in "Example 3: y = e^(3x² + 7x)" is never clipped), and the seek bar says them in words. The preview stays whole inside the player at both ends of the bar (`previewShift` in `seekPreview.ts`). A video that fails to load shows "We couldn’t load this video." with Try again, also when it failed before the player was listening (offline, or a cache read the browser refused) and when Play is pressed on one that already failed (`Html5Player.tsx`). The message is drawn over the control bar (on a player under 360 px without its icon, with 12 px of padding and a 16 px title), so Try again takes a tap on a phone; the bar under it is inert while it shows, focus that was in the player moves to Try again, and Try again gives focus back to the bar's Play before it goes.<br>**Below the video:**<br>• "Up next: Practice" bar (always this lesson's practice; pinned to the bottom on phones).<br>• A "review your mistakes" card if the lesson has mistakes. It was kept because the owner's list didn't mention it (unconfirmed, 11.1 #9).<br>• Tabs **Notes** (step reveals, quick checks, "Watch this part" links) and **Transcript** (clickable, follows the video). The open tab is remembered per history entry (sessionStorage `tangent.lessonTab.v1`, `pages/lessonHistory.ts`), so Back from practice reopens that tab at its scroll position; a tab's body is built only once it is opened, then kept.<br>• Previous / Next lesson.<br>**Jumps (Dec 2026):** a "Watch this part" or chapter jump that comes up short (a scroll refresh or a layout change cut it off) is redone, at most twice, the last time instantly, and stops as soon as the learner scrolls, taps or presses a key (`guardedScroll` in `lib/motion/scroll.ts`, `components/video/videoJump.ts`); scroll refreshes wait for a scroll to end.<br>An old link with the course id, `/course/<course id>/<unit>/<lesson>`, moves to the slug address, keeping `?t=` and the hash. |
| Practice | `/practice/<lesson-slug>` (an old id-style link moves to its slug; an old `?skill=<key>` only feeds the anonymous counts) | **No start screen** (owner, Nov 27): the page opens on question 1 under a link back to the lesson; the set starts at the first Check or "Show me how".<br>**Runner:** Show a hint (before checking), Show me how, Check. A question's typing tip (Unit 3's ln tip, first principles' "Enter just what goes inside the brackets.") shows under its stem or its part's prompt, on screen only, never on paper (`Problem.tip`, `ProblemPart.tip`, 5.6). **Every Check shows the full feedback at once** (owner, message 1; `FeedbackPanel.tsx`, `PracticeRunner.tsx`):<br>• **Right:** a short celebration, the solution collapsed under "See the solution".<br>• **Wrong:** "Not quite", your answer beside the correct answer, why it is wrong (the recognised mistake, else the general pattern; a part with neither gets "Compare your work with the steps below to find where it went off track.", once a question, on the first such part), the worked solution step by step in the video's method ("How to solve it") and a Rewatch link to the moment in the video (a chapter title's caret powers raised), then **Next question**. There is no second try, since the answer and the steps are already on screen.<br>• **Show me how:** the same panel headed "Here’s how to do it" ("Not answered" in test results), with no "why" line on its parts, since the headline already says nothing was entered; counted as left blank. A blank part beside answered ones still says "No answer this time."<br>• **How the answer was read:** when the checker reread a power the box ended early or late, or "ln 7(…)" as (ln 7)(…), the panel says so ("We read your answer as ..."; one note when both happened; 5.6).<br>The one Check is what counts, for the score and for review. Fresh questions of the same kind come from the bonus question and from Practice my mistakes.<br>**After a Check (Dec 2026):** the page stops with the top of the feedback just under the header, the verdict in view (`feedbackScroll.ts`), and the action row with Next question stays on screen: pinned on phones, and from 640 px up sticky at the bottom of the screen while its own place is below it (`ActionBar`'s `sticky`). It counts as held only while its own place is below the screen: the observer's area reaches far above the screen (`PASSED_REACH`, as Up next's does), so an instant jump past it (a scrollbar drag, find in page, Home or End with no smooth scrolling) never leaves it held. While held it publishes `--app-held-h` (scroll padding, toasts, the math box over the keyboard) and no room under the footer; `--app-pinned-h` is set only while it is pinned on phones. With the on-screen keyboard open, the page moves only once the keyboard has closed (MathLive hides it 300 ms after focus leaves the math box; `afterKeyboardCloses` in `feedbackScroll.ts`, at most 500 ms), measured with the row where it rests; a reveal that comes after the question has gone (Next pressed meanwhile) does nothing.<br>**After the set:** a Khan-style bonus question. Its answer is saved with the set but not as one of its answers, so a missed bonus leaves the score as it was and a redeemed set saves n of n (5.7). The end card offers the next lesson or unit test, Back to the lesson, and Practice my mistakes. Leaving a set with every question answered (a link, Back, a reload, closing the tab, at the bonus offer too) finishes it, as review sets do (`problem/leaveSet.ts`); a set left with a question unanswered stays unfinished. The summary opens at the top of the page (review and the untimed unit test too): finishing a set scrolls to the top (smoothly unless motion is reduced; at once when leaving the page finished it, so back from the back/forward cache it is at the top), and the summary focuses its score without scrolling, so that scroll is never cut short (`SessionSummary.tsx`, `finish` in `PracticeRunner.tsx`). |
| Unit test | `/test/<unit-slug>` (`?mode=untimed` for an untimed practice version that doesn't change levels) | **Intro:** time limit, questions and marks; the instructions line, which since Dec 2026 is true for every question the test can hold (`instructionsFor` in `AssessmentIntro.tsx`): "Show all work on paper. Give exact answers." where no question takes a rounded answer (Units 1 and 3), "Show all work on paper. Give exact answers unless a question says you may round." where some do (Unit 2, with related rates); sections; the calculator rule ("No calculator, as on your class’s test for this unit."; none for Units 1-3); the best timed result in the site's level words ("Best: Below Level 1 (20%) · Dec 4", `levelLabel`, as on the home and unit pages).<br>**During:** timed; an attempt resumes after a reload and is handed in automatically when time runs out.<br>**Results:** marks, the Ontario level per category and a per-question review. They come back only on a reload of the test page, or when a phone restores a discarded tab there (`isReloadOfThisPage` in `assessment/storage.ts`); a typed address, a bookmark or Back opens the start screen. After "Retake with new questions", or a run handed in in another tab, the start screen opens at the top with focus on its title, or on the notice above it that says why (`assessment/introFocus.ts`). |
| Exam | `/exam/calculus-and-vectors` | "Calculus Final Exam": one part per unit, sectioned by category; 66 questions, 130 min (4.2), one sitting. Its start screen reads "... Give exact answers unless a question says you may round." (it holds related rates), and its results and focus work as the unit test's. |
| Mastery challenge | `/challenge/*` redirects to `/` | **Removed Nov 28** with skills and levels in everything students see (owner; `b34dc09`). Old saved challenge sets still replay by its level rule (5.7). |
| Review | `/review` (`?lessonId=<slug>`, `?focus=due`; an old `?lessonId=<id>` becomes the slug) | Personalised set: mistakes first, then skills due for spaced review, then the weakest skills. Like practice, a set left with every question answered is finished. |
| My progress | `/progress` | **Tabs:** Overview, Activity, Mistakes.<br>**Overview has:** the numbers (questions answered, accuracy, minutes watched and practicing, the streak), review due, "Practice my mistakes" ("N mistakes still to fix."), the lessons, tests and exams, practice history, days active and your data (no levels or weak spots since Nov 28).<br>**Mistakes to fix (Dec 2026):** the Mistakes tab's badge, that Overview row (shown whenever one is to fix) and the log's status line ("Showing 6 of 6 mistakes. 3 still to fix.", questions left blank counted apart) count the same mistakes, and each such log row carries an outline "To fix" tag (`components/progress/mistakesToFix.ts`). A named mistake stays to fix until review's question aimed at it is answered right; any other wrong answer until a later right answer on the same kind of question; one on a held-back question never counts. A row's headline names a recognised mistake from any part, and says "No answer entered" only when every wrong part was blank; a headline with maths is named with its maths in words (`MathText`'s `spoken`, 5.6), since Chrome leaves KaTeX's MathML out of the row button's name. Known limit: hovering a row underlines only the last box of a formula in its headline (the tie's last box is inline, 5.6). The Activity and Mistakes panels each have a hidden h2, closed rows keep an empty panel for `aria-controls`, and a practice set's time includes its bonus question's (`practiceTime.ts`), and Practice history and the Activity log say it the same way (`formatDuration`: "45 s" under a minute, never "1 min" or "< 1 min"; the row's detail too). |
| Settings | `/settings` | **Sections, in order:** Display (theme, reduce motion); Video (captions, quality, speed); Progress (weekly streak); Your data (download, import, reset); Anonymous counts (wherever the counts are on); Account (wherever accounts are on). Video quality is hidden on the static site, which has one quality per lesson.<br>**Reset, signed in (Dec 2026):** the confirm says the progress syncs to the account first, then signs out; it uploads first, and if that didn't reach the account it asks "Reset progress now?" (Cancel focused, or "Reset anyway") instead of deleting what never synced. While it works, the dialog's button reads "Resetting…" and keeps focus (both buttons `aria-disabled`, never `disabled`, in `ConfirmDialog`, so Tab still cycles inside the dialog and a press does nothing). Signed out, it clears this device as before (5.7). |
| Account | `/account` | Sign in or create an account (username and password only, 2.3). Signed in: the account, Sign out (which asks first when the final upload didn't reach the account, 5.7) and Delete account; change password is in Settings › Account. A new password (sign-up or change) over 200 characters gets "Use 200 characters or fewer." before anything is sent. After a sign-up, sign-in or sign-out, focus moves to the new view's title; the title rises into place only as the page loads, and a swapped-in view shows it at once (`revealTitle` in `AccountPage.tsx`: a title hidden by the reveal ignored `focus()`). A sign-up refused by the hourly limits says "Too many new accounts right now. Try again later."; a locked sign-in still says "Too many tries. Wait a few minutes." (5.8, Rate limits). |
| Print pages (no app chrome) | `/print/notes/<lesson>?v=blank\|filled`, `/worksheet/<lesson>?seed=N[&v=solutions]`, `/print/unit/<unit>?kind=notes\|notes-filled\|workbook\|workbook-solutions` | Jensen-style printables. The worksheet seed is fixed per lesson, so the worksheet and its solutions always match. "New questions" picks a random seed.<br>**Since Dec 2026:** each worksheet's header has one answer rule, true for every question on it: "Show all work on paper. Give exact answers, or round to two decimal places." on a related-rates sheet, whose questions then drop their own rounding sentence, and "Show all work on paper. Give exact answers." elsewhere (`print/worksheetSet.ts`). No typing tip is ever printed. A question is kept whole on one page only when it is estimated at half a page or less (`print/printFit.ts`); its steps and each prompt with its answer stay together. Its stem stays with its first part only when that opening (the stem, its graph, the first prompt with its choices or answer line) is estimated at half a page or less (`keepStemWithFirstPart`); a taller one, such as a student's work to check, may end a page with its first part on the next, and that part then has the print top padding, while the stem always keeps its graph (the cones solutions, set 72354, had a page holding only the last step and the Video line). On paper a list of choices prints one to a row, and an answer in the Answers box spans both columns, when a piece of its maths that cannot wrap is estimated wider than half the page (11.5 em, `widestPiece` and `HALF_WIDTH_EM` in `printFit.ts`, with room for the estimate's largest measured error of 4.6%; at 12 em a first principles choice ran 3 px off the page); the screen is unchanged, two to a row from 640 px. (The first principles limit choices ran off the page, so Chrome printed the Unit 1 workbook at about 92%.) On paper the footer closes the last question (`WorksheetSheet.tsx`; on screen it stays at the end of the sheet): on a worksheet its copy sits inside the last part after the working space (the working space always prints with the last part), and on the solutions it follows the Video line, which stays with the last step (a footer at the sheet's level printed alone, Dec 5). A unit workbook's own footer comes right after the last sheet's (`paperAfter`). A notes package's footer, and a lesson notes page's, print the same way: on paper a copy closes the last lesson's last block, in one box with it (`NotesSheet`'s `paperAfter`; kept whole when that block is, `keepNotesBlockWhole` in `printFit.ts`), and the footer after the notes is screen only (it printed alone on the last page of the Unit 3 notes package). A unit package's cover is a little tighter on paper, so its contents table fits on page 1. The printed notes' text paragraphs, checks and "Think about it" blocks have 4 px of top padding on paper (`print:pt-1`), so a raised power never prints a speck at the foot of the page before, and the checks and "Think about it" blocks 4 px at their foot too (`print:pb-1`), so a denominator at a page's foot never prints a speck at the top of the next (Unit 2 notes). Rule titles are in sentence case; a worked example prints "EXAMPLE 2:" and its title once (`exampleTitleTail` in `lesson/notesText.ts`; screen readers hear "Worked example 2: ..." once, in its own case, not the eyebrow's capitals, and just "Worked example" for an untitled example); caret powers in titles, goals and Video lines print raised (`lesson/caret.ts`, `CaretText`, `print/PrintText.tsx`). The toolbar is pinned only in windows at least 640 px wide and 600 px tall, and the unit print page's version pills wrap on phones. |
| Redirects | `/search` → `/`; `/quiz/<id>` → practice; `/challenge/*` → `/`; an old id-style link (for example `/practice/mcv4u.u2.power-rule`) moves to its slug address (Dec 2026). | `useSlugRedirect` (`site/src/pages/slugRedirect.ts`) replaces the history entry and keeps the query, the hash and the history state; old ids in `?lessonId=` (review) and `?skill=` (practice) become slugs. Used on practice, review, the unit test, the exam, the worksheet, both print pages, the unit page and the lesson page (those two also take the course id in the path). An unknown id never redirects, so it still shows "not found". |

**Search engines are blocked** by a `noindex, nofollow` meta tag plus `robots.txt` `Disallow: /`. The owner hasn't decided whether to allow listing.

### What was removed, and why

| Removed | Why / when |
|---|---|
| Lesson quizzes | Owner, Nov 4 |
| University and other courses, per-unit "coming soon", "Coming later" unit labels | Owner, Nov 5 (only published content plus Vectors) |
| 3Blue1Brown-style stripped design | The owner asked for a simpler site; it was built Nov 5 15:46; he rejected it the same evening ("too too simple") |
| Home "How it works" section and its hero button | Owner screenshot, Nov 5 23:13. The redesign added a new "How Tangent works" section (two columns, Learn and Practice) by his Nov 26 decisions (`docs/REDESIGN.md` section 1); the hero button stays gone. |
| City names, course codes, ids in URLs | Owner, Nov 6 00:02 |
| Course page, Courses page, Search page, header search, theme toggle, hero checklist, University prep pill, lesson summary, lesson side cards, lesson resources box, Chapters and Corrections tabs, "Practice a skill" sections | Owner's 15 annotated screenshots, Nov 6 01:52 |
| "Skills in this lesson" box on lesson pages | A judgement call in the same change ("Say the word if you want it back"). Not confirmed by the owner. |
| Em dashes in student-facing text | Owner, Nov 6 02:41 |
| Report a mistake, 1080p choice (live site only) | **Report a mistake:** the owner's decision in the Nov 16 brief (its decision table: leave it off, since it changes what students see; `reports: !STATIC_SITE`). It is not the hosting: the API host has been live since Nov 16. **1080p:** Pages publishes only the 720p files, so Settings hides Video quality there. **Sign in and saving progress across devices** were off on the live site until Nov 16, when the static Pages hosting had no server (the owner chose Pages knowing this, Nov 5); they have been live through the API host since (5.8). |
| Teacher or class tools | Never built (owner, Nov 4) |
| Mastery challenge, skill grids and squares, levels per kind of question, skill practice links | Owner, Nov 28 (`b34dc09`, the redesign): progress is shown in lessons, units and questions only. The engine still uses skills to build questions and schedule review. |

---

## 4. Course content

### 4.1 Lessons (14 published; 3.1 and 3.2 in `70298c8`, live since Nov 15)

- Unit slugs: `derivatives` (Unit 1: Derivatives), `derivative-applications` (Unit 2: Derivative Applications), `exponential-and-logarithmic-derivatives` (Unit 3: Derivatives of Exponential & Logarithmic Functions).
- Course slug: `calculus-and-vectors`; course id `mcv4u`.
- Internal lesson ids are permanent progress keys. Power rule and quotient rule keep their old `mcv4u.u2.*` ids even though they sit in Unit 1.

| No. | Title | Slug (URL) | Internal id | Media id (video file) | Video | Practice (questions / avg min) | Skills | Ext |
|---|---|---|---|---|---|---|---|---|
| 1.1 | The Derivative from First Principles | `derivative-from-first-principles` | `mcv4u.u1.first-principles` | `first-principles` | 863.5 s (14:23) | 8 / 20.2 | 5 (+1 held back) | |
| 1.2 | The Power Rule | `power-rule` | `mcv4u.u2.power-rule` | `power-rule` | 692.0 s (11:32) | 11 / 20.2 | 6 (+1 held back) | |
| 1.3 | The Product Rule | `product-rule` | `mcv4u.u1.product-rule` | `product-rule` | 391.3 s (6:31) | 8 / 20.3 | 5 | |
| 1.4 | The Quotient Rule | `quotient-rule` | `mcv4u.u2.quotient-rule` | `quotient-rule` | 188.9 s (3:09) | 8 / 19.2 | 5 (+1 held back) | |
| 1.5 | The Chain Rule | `chain-rule` | `mcv4u.u1.chain-rule` | `chain-rule` | 553.7 s (9:14) | 11 / 19.8 | 5 | |
| 2.1 | Second & Higher-Order Derivatives | `higher-order-derivatives` | `mcv4u.u2.higher-order-derivatives` | `higher-order-derivatives` | 446.5 s (7:26) | 9 / 19.8 | 6 | |
| 2.2 | Implicit Differentiation | `implicit-differentiation` | `mcv4u.u2.implicit-differentiation` | `implicit-differentiation` | 501.7 s (8:22) | 8 / 19.8 | 7 | yes |
| 2.3 | Related Rates: A Growing Balloon | `related-rates-circles-spheres-squares` | `mcv4u.u2.related-rates-circles-spheres-squares` | `related-rates-spheres` | 597.4 s (9:57) | 8 / 19.6 | 2 (+2 held back) | yes |
| 2.4 | Related Rates: Two Cars Moving Apart | `related-rates-cartesian` | `mcv4u.u2.related-rates-cartesian` | `related-rates-cartesian` | 739.9 s (12:20) | 7 / 20.7 | 2 (+1 held back) | yes |
| 2.5 | Related Rates: Filling a Conical Tank | `related-rates-similar-triangles` | `mcv4u.u2.related-rates-similar-triangles` | `related-rates-cones` | 687.1 s (11:27) | 7 / 20.2 | 2 | yes |
| 3.1 | The Number e | `the-number-e` | `mcv4u.u3.the-number-e` | `the-number-e` | 369.2 s (6:09) | 9 / 20.9 | 6 | |
| 3.2 | The Natural Logarithm | `natural-logarithm` | `mcv4u.u3.natural-logarithm` | `natural-logarithm` | 341.4 s (5:41) | 9 / 19.8 | 5 | yes |
| 3.3 | Derivative of the Exponential Function aˣ | `derivative-of-b-to-the-x` | `mcv4u.u3.derivative-of-b-to-the-x` | `derivative-of-a-to-the-x` | 286.7 s (4:47) | 9 / 20.1 | 5 | |
| 3.4 | Derivative of the Logarithmic Function logₐ x | `derivative-of-log-b` | `mcv4u.u3.derivative-of-log-b` | `derivative-of-log-a` | 396.0 s (6:36) | 9 / 20.1 | 5 | yes |

Practice numbers come from `npx tsx scripts/measure-assessments.ts`, run Nov 14 and averaged over 40 builds (2.3 and 2.4 again on Dec 4, after their practice was held back to what the videos teach).

**Held back** (generators exist but are never asked: not in practice, the unit tests, the exam or review; `src/engine/heldBack.ts`, rule 2.1 #3):
- **Waiting for an "Equations of Tangents" video:** `mcv4u.first-principles.slope-at-point`, `mcv4u.power-rule.tangent-slope`, `mcv4u.quotient-rule.tangent-slope`, in `heldBackSkills` in `first-principles.ts:353`, `power-rule.ts:305` and `quotient-rule.ts:259`. When that video exists, move them into `skills` and practice. Also update the Unit 1 case in `assessments.test.ts` that asserts Unit 1 still has held-back skills, and re-measure Unit 1 against its 60-min check.
- **Related rates (Dec 2026, owner rule 2.1 #3):** in Two Cars (`related-rates-cartesian.ts`), `mcv4u.related-rates.ladder` (the sliding ladder: a constant length and a negative rate); in the balloon lesson (`related-rates-circles-spheres-squares.ts`), `mcv4u.related-rates.circle-square-area` and `mcv4u.related-rates.sphere-cube-volume` (circles, squares, spheres' and cubes' volume, and finding dr/dt or ds/dt from a given rate). They wait for a video that teaches them: Related Rates Part II plans a sphere's volume with dr/dt found from dV/dt (`RECORDING_PLAN.md` V22); no planned video has the ladder, circles or squares yet. The two lessons' notes and goals no longer offer them (the "From us (not in the video)" lines about them taken out; the other "From us" tips stay).
- **Review never asks one** (`buildReviewSet` takes its due items from `reviewDueSkills`: the due skills less unknown and held-back ones); old answers on them stay in the mistakes and activity logs. A count of what review will ask should come from `reviewDueSkills` too, so it matches the set. `assessments.test.ts` ("held-back skills") checks that no unit test or exam asks one, `session.test.ts` that review doesn't.

**Per-lesson facts worth knowing**
- **First Principles.**
  - The board title is misspelled "First Principals"; a title callout covers it from 0 to 8.6 s.
  - Answers: 6x − 5 and 1/√(2x−1).
  - 13 callouts. Two silent writing stretches play at 2× speed.
- **Power Rule.**
  - The intro is take 12 of 12 from IMG_7674.
  - Example 5 is missing a minus until about 10:49, covered by a correction.
  - 17 callouts.
- **Product Rule.**
  - **Board error:** Example 1's expansion drops terms, so the board says 15x⁴ − 3x² when the correct answer is 15x⁴ + 6x² − 1.
  - Corrections appear at 2:09 and 2:22, the notes are correct, and the slip is also a practice misconception. The teacher should re-record about 25 s.
  - The greeting is from IMG_7684 (Nov 3), so the outfit and board change at 0:03.
- **Quotient Rule.**
  - One example, h(x) = (2x+1)/(x²−3).
  - The words "product and" are cut from the shared greeting.
  - A stale code comment (line 204) still says the product rule has no lesson. The pop-up at about 23.4 s that recaps both rules is correct and stays.
- **Chain Rule.**
  - Power case only (the teacher says it is the only case in this unit). This one lesson replaced the planned "Function Notation" and "Chain Rule with Power Rule" lessons.
  - 17 callouts.
  - There is no Leibniz generator and nothing is held back here. Leibniz notation belongs to the planned `chain-rule-leibniz` lesson (`chain-rule.ts` line 13).
- **Higher-Order Derivatives.** Answers 252x⁵, 9/(8√x⁵) and y″ = 2/x³; y″(1) is evaluated. Velocity is left out; it has its own planned lesson.
- **Implicit Differentiation.** The tangent line is given in standard form (3x − y − 1 = 0). The teacher blocks most lines, so key lines are typeset as callouts. Practice asks the tangent question's part (b) in standard form too (Dec 2026): its box has no "y =", the answer shows as Ax + By + C = 0 (`ExpressionAnswer.displayLatex`, 5.6), and the slope form or any multiple of the standard form is accepted.
- **Related rates.**
  - Answers: 20π ≈ 62.83 cm²/s, 34 km/h and 1/π m/min.
  - In the cone video the teacher says "metres squared per minute"; four correction callouts give m³/min.
  - The cone lesson shows both of his methods.
  - Practice covers only what each video teaches (Dec 2026, rule 2.1 #3). The balloon: the sphere's surface area with the radius given, or the surface area given so r comes first (his example's shape), and "find the mistake" on it. Two Cars: both leaving together, a later start in whole hours (his example's shape) and with a half hour, and "find the mistake". The ladder, circles, squares and volumes are held back (above).
  - **Layout on phones (Dec 2026):** step 1 of every worked solution, in practice and in the three lessons' notes, names the givens in its sentence and shows only "Find: …" on its display line (`givensStep` in `related-rates-common.ts`); in Two Cars a and b (rate × time) get a line each, and the "Distance = rate × time" and "Equations (1) and (2)" rule boxes are one display each (`\begin{gathered}`) with a line per equation (as two `$$` paragraphs in a row, each kept its display margins and left a gap of 54 to 57 px), so no display line holds both and no display holds a `\qquad`; `related-rates-notesDoc.test.ts` also checks every lesson's notes for two display paragraphs in a row. A line still too wide for a 320 px phone scrolls, with a fade at its right edge (5.6, Display).
- **Unit 3.**
  - **Typing ln of a number.** The aˣ and logₐ x questions carry a screen-only tip that names every base their answers use ("Type ln 7 as ln(7)." with the maths typeset; `Problem.tip`, set by `typeLn` in `derivative-of-b-to-the-x.ts`), shown under the stem and never printed (Dec 2026; before, it sat in the stem and printed on worksheets). The checker also reads "\ln 7(…)" the course's way, as (ln 7)(…), when the answer as typed is wrong (5.6), and the aˣ worked solutions end in that bracketed form, (3 ln 7)(7^(3x+2)).
  - **Typing powers.** The answer box has MathLive's `smartSuperscript` on (`MathInput.tsx`), so typing 3^2x or e^8x ends the power after the first digit, and after a bracket or a letter the box stays in the power until the student presses →. When the answer as typed is wrong, the checker tries longer and shorter readings of each power of a number or of e (`engine/powerReadings.ts`, called from `checkPart` in `engine/check.ts`), marks the answer right or names the known mistake, and shows "We read your answer as ..." (`powerReadNote` in `components/problem/messages.ts`). No stem carries a typing tip for powers; the e lesson's "Type the power of e in brackets" tip was removed because e^(3x)(6x+7) with no → put (6x+7) in the power. Two permanent tests type every published answer the way the box sends it (`engine/powerReadings.sweep.test.ts`).
  - The aˣ and logₐ x notes now point to The Number e and The Natural Logarithm instead of saying "not on the site yet" (done in `70298c8`).
  - **The Number e.** He states (eˣ)′ = eˣ without showing why. Five examples, both chain-rule layouts (Leibniz, and f′(g(x))·g′(x)), the product rule with e, and y″ of xe^(2x). 18 callouts cover his "y =" lines, the missing brackets in Example 3, "times" for "plus" and "power rule" for "product rule".
  - **The Natural Logarithm.** He states (ln x)′ = 1/x (his plug for a proof video is cut). Four examples: ln 8x in Leibniz, ln of a polynomial, ln(2x³)/x² by the quotient rule, ln(xe^(2x)) with the product rule inside. It keeps the Extension badge (11.1 #12). 14 callouts.

### 4.2 Assessments now

The unit-test and exam figures come from `measure-assessments.ts`, run Dec 4 in the working tree, after the related-rates practice was held back to what the videos teach (4.1). From Nov 15 (`70298c8`, e and ln included) until then, Unit 2's test was 22 questions / 45 min / 76 marks and the exam 69 questions / 135 min / 216 marks. The checks come from `assessments.test.ts`. Rechecked Dec 6 on the working tree after the fix round (`npx tsx scripts/assessment-facts.ts --check`): the same numbers. They are in `64c56f9` and not released yet, so the live site still has the Nov 15 numbers (section 0, Published). With the fix round, the site reads them from a generated file instead of planning while a page renders (5.6, "Precomputed assessment facts").

| Assessment | Questions | Time limit | Marks | Target | Test-suite check |
|---|---|---|---|---|---|
| Unit 1 test | 26 | 45 min | 74 | 30 | at most 60 |
| Unit 2 test | 19 | 40 min | 66 | 30 | at most 60 |
| Unit 3 test | 21 | 45 min | 66 | 30 | at most 60 |
| Practice exam | 66 | 130 min | 206 (U1 74, U2 66, U3 66) | 90 | at most 150 |

In `70298c8` the exam check went from 120 to 150 min (option (a) of 11.1 #1, the default offered to the owner), and the 60-min check now covers every unit test, not only Unit 1's. If he picks (b) or (c) instead, change `planAssessment` and these checks before publishing.

**How a test is planned** (`planAssessment` in `src/engine/assessments.ts`):
1. Take one item per skill of every ready lesson in scope.
2. While the total is over target, swap the longest item for a shorter variant. No skill is ever dropped.
3. Add second items (at most 2 per skill) only while the total still fits.
4. Round the estimate up to 5 minutes for the time limit.
5. The plan depends only on content, so the blueprint is exactly what each attempt gets (fresh seeds every attempt).

**Each new lesson adds to the exam.** The Unit 3 Recap, Units 4-5.5 and the Equations of Tangents skills will push it past 150 min under full coverage, so the owner's answer to 11.1 #1 matters more with every lesson.

### 4.3 Planned, not yet recorded (`soon(...)` entries in `site/src/content/mcv4u/course.ts`)

There are 25 entries, in class order within each unit (27 before The Number e and The Natural Logarithm were published on Nov 15).

| Unit | Planned lessons |
|---|---|
| Unit 1 (6) | Differentiability; Limit Laws (ext); Equations of Tangents; Composite Functions; The Chain Rule Part II: Leibniz Notation (`chain-rule-leibniz`); The Chain Rule Part III: Combining the Rules (`combining-the-rules`) |
| Unit 2 (3) | Velocity and Acceleration; Related Rates Part II: Spheres, Cylinders, Prisms (ext); Related Rates Recap: the 6-Step Strategy (ext) |
| Unit 3 (1) | Exponential & Logarithmic Recap (`exponential-logarithmic-recap`, ext). The Number e and The Natural Logarithm were planned here and are published (4.1). |
| Unit 4 Optimization (5) | absolute-extrema, maximizing-area, volume-and-surface-area, exponential-optimization, cost-distance-time |
| Unit 5 Curve Sketching (8) | increasing-decreasing, first-derivative-test, concavity-and-inflection, second-derivative-test, sketching-polynomials, holes-and-asymptotes (ext), sketching-rational-functions (ext), sketching-more-rational-functions (ext) |
| Unit 5.5 Trig Derivatives (2) | derivative-of-sine, derivatives-of-cosine-and-tangent |
| Units 6-9 (vectors) | Geometric Vectors, Algebraic Vectors, Lines in a Plane, Equations of Planes. No lessons yet; the site shows only "Coming soon: Vectors". |

- **Unit 3 order** in `course.ts` (lines 88-94): the-number-e, natural-logarithm, derivativeOfBToTheX, derivativeOfLogB, recap. That matches the class order.
- **Shipping e and ln renumbers the live Unit 3 lessons.** Lesson numbers are "position among published lessons", so aˣ becomes 3.3 and logₐ x becomes 3.4. Students who finished aˣ will see "Up next: The Number e". Progress keys are unaffected.
- **Test targets:** every unit has `test: { targetMinutes: 30 }`, and the course has `exam: { targetMinutes: 90 }`.
- **Calculator policy** (class rule, in `calculatorRule`): none for Units 1, 2, 3 and 5.5; allowed for Units 4 and 5.

### 4.4 Curriculum sources (all in `docs/`)

- **`docs/curriculum/`:**
  - `COURSE_MAP.md`: a 40-lesson outline with proposed skills (39 in `course.ts`, where one Chain Rule lesson covers two). Its totals and Video column match the 14 published lessons. It marks the ln lesson "[EXT: ln derivative]".
  - `METHODS_AND_NOTATION.md`: the house style. Tangent lines in standard form Ax + By + C = 0, positive exponents, factored answers, a "∴" line at the end of every solution, lim on every line, no "u" in Leibniz on tests. §10 lists the known slips in the class materials.
  - `TEST_FORMAT.md`: its top override note is the owner's rule; ignore its 75-min and lesson-quiz advice.
  - `RECORDING_PLAN.md`: videos V01 to V48 with our own SymPy-checked board examples. Its statuses match the 14 published lessons (15 videos of the plan recorded, 33 to record, about 6.2 h).
  - Per-unit digests: `unit-1-derivatives.md`, `unit-2-related-rates.md`, `unit-3-logarithmic.md` (its Day 2 notes say the ln proof "may be on the test"), `unit-4-optimization.md`, `unit-5-curve-sketching.md`, `unit-5.5-trig-derivatives.md`.
  - Extra test digests: `extra-u1-notes-and-set-1.md`, `extra-set-2.md`, `extra-set-3-and-ap.md`.
  - `raw/`: 573 files, gitignored, never publish.
- **`docs/research/`:**
  - **`PARITY_PLAN.md`:** its top "OWNER DECISIONS" block overrides its body, with one exception. **Item 3 ("Mastery challenges can raise a skill up to Mastered") was not the owner's call** (Nov 4 19:34 EST; he never answered it). It is listed as 11.1 #8.
  - `khan-learner.md`, `khan-content.md`, `jensen.md`, `3b1b.md`.
  - `img/`: gitignored.
- **Build workflow output:** `docs/content_v2_result.json` and `docs/parity_v3_result.json` are machine output of the Nov 4 and Nov 5 build workflows. Historic, but parity_v3 holds the sync-size note (5.8).
- **`reports/MCV4U curriculum misconceptions mastery.md`** (gitignored; the research notes are in `research_notes/`):
  - Ontario context: first principles is mandatory, and from 2026-27 marks are 65% classwork, 25% final exam and 10% attendance.
  - A misconception catalogue.
  - Its outline and quiz recommendations are superseded.

---

## 5. Code map

### 5.1 Stack

- **Build and UI:** Node v25.9.0, TypeScript ~7.0.2, Vite 8.3.5, React 19.3.1, react-router-dom 7.18.5 (data router, lazy pages), Tailwind 4.3.4 (tokens in `src/index.css` `@theme`).
- **Maths:** KaTeX 0.19.1 to render, MathLive 0.111.4 for input (fonts in `public/mathlive`).
- **Server:** Express 5.3.0 + `node:sqlite` + cookie-parser.
- **Tooling:** Vitest 4.1.12, oxlint 1.91.0, tsx, concurrently.
- **Compute Engine:** `@cortex-js/compute-engine` 0.173.0 is installed but used only as a reference inside `src/engine/latex/differential.test.ts`. The site's answer checking is our own parser.
- **Motion and the 3D ring (since the Nov 30 redesign):** `gsap` 3.15.1 and `three` 0.187.0, pinned exactly (`docs/REDESIGN.md` section 1).
- **Fonts:** Inter Tight (one variable font, weights 400 to 600) and JetBrains Mono, from Google Fonts, since the Nov 30 redesign (before it: Bricolage Grotesque and Figtree).
- **Rules:** don't add npm dependencies; `site/.gitattributes` controls line endings.

### 5.2 Folders

| Path | What |
|---|---|
| `site/src/pages/` | Pages: HomePage, UnitsPage, UnitPage, LessonPage, PracticePage, UnitTestPage, ExamPage, ReviewPage, ProgressPage, SettingsPage, AccountPage, PrivacyPage, NotesPrintPage, WorksheetPage, UnitPrintPage, AdminPage, NotFoundPage (ChallengePage went with the challenge, Nov 28). Also `slugRedirect.ts` (old id links to slug addresses) and `lessonHistory.ts` (the lesson tab per history entry). Every route loads its page through `components/layout/lazyRoute.ts` (5.4). |
| `site/src/components/` | **`course/`:** courseHelpers.ts (`paths`, `lessonNumber`), UnitsOverview.tsx, LessonBreadcrumb.tsx<br>**`lesson/`:** the lesson page's parts and the notes renderer (`LessonResources.tsx` is gone: a lesson's printables are `LessonPrintLinks` on its row in `unit/UnitLessonRow.tsx`); `caret.ts` and `CaretText.tsx` (powers typed with a caret, shown raised and read in words), `ContentText.tsx` (goals with such powers)<br>**`unit/`:** the Unit page's rows (UnitLessonRow.tsx with LessonPrintLinks, UnitTestRow.tsx)<br>**`video/`:** player, callouts, prefs, `captions.ts` (the newest cue), `videoJump.ts` (jumps to the player)<br>**`math/`:** `MathText` (re-exports `Tex` from `Tex.tsx`), `renderInline.tsx` (inline layout shared with the notes), `scrollCue.ts`, `MathInput` and the keyboard<br>**`problem/`:** PracticeRunner, FeedbackPanel, ProblemCard, `feedbackScroll.ts`, `leaveSet.ts`<br>**`progress/`:** the My progress parts, `mistakesToFix.ts`, `practiceTime.ts`, `resetFlow.ts`<br>**`account/`:** the account forms and menu, `useSignOutFlow.ts`, `SignOutConfirm.tsx`<br>**`print/`:** the sheets, `worksheetSet.ts` (one answer rule per sheet), `printFit.ts`, `PrintText.tsx`<br>**`layout/`:** SiteHeader, SiteFooter, navItems.ts, MobileTabBar, RouteError, `lazyRoute.ts`<br>**Others:** `assessment/` (TimedAssessment, AssessmentIntro), `home/` and `stage/` (the home page and the 3D ring, `docs/REDESIGN.md`), `feedback/` (ReportButton) |
| `site/src/content/` | **`index.ts`:** published view and address keys<br>**`types.ts`**<br>**`mcv4u/course.ts`:** the full plan<br>**`mcv4u/lessons/*.ts`**<br>**`mcv4u/skills/*.ts`:** plus tests; `index.ts` is the registry; `u1-l1-demo.ts` and `demoLesson.ts` are test fixtures only |
| `site/src/engine/` | Problem generation, checking, sessions and assessments (5.6) |
| `site/src/lib/` | `nextStep.ts`, `progress/` (store, mastery, selectors, sync, transfer), `api.ts`, `search/` (still tested but no UI uses it) |
| `site/src/config.ts` | Flags and text constants (5.4) |
| `site/server/` | Express API: the dev server, and live on the Oracle VM since Nov 16 (5.8) |
| `site/scripts/` | `deploy-pages.mjs` (with `pages-site.ts`), `publish-committed.sh`, `publish-preview.sh`, `check-committed.sh`, `measure-assessments.ts`, `assessment-facts.ts` (5.3), `export-problems.ts`, `make-teasers.mjs`, `admin-relist.ts`, `backup-db.ts`, `replacement-rollback.ts` |
| `site/media/` | **`videos/`:** 1080p masters and 720p copies, 4.6 GB, gitignored except demo.mp4<br>**`posters/*.jpg` and `captions/*.vtt`:** tracked; the captions are hand-corrected |
| `site/docs/ARCHITECTURE.md` | Architecture spec (its site map is a summary; section 3 here and `docs/REDESIGN.md` win) |
| `media/` | `pipeline/*.py`; `analysis/*.json` (tracked); `edl/*.json` and `*.render.json` (tracked); `work/`, `scratch/` and `previews/` (gitignored) |
| `deploy/` (gitignored) | `site/` (the Pages repo with its own .git, 890 MB), `web-videos/` (published 720p files, 797 MB; keep), `build/`, `build-check/` (stale), `.passlog/` (172 MB of x264 logs) |
| `launch.json` | Preview config named `tangent` |

### 5.3 Commands

Run these from `site/` unless noted.

| Task | Command |
|---|---|
| Dev preview | `preview_start` with name `tangent` (runs `npm --prefix site run dev`). Vite runs on 5173 and the API (`tsx watch server/index.ts`) on 8787 (`API_PORT`). Vite proxies `/api` and `/media`. Dev ignores `PORT`. Don't stop the owner's preview; agents use their own ports and kill them afterwards. |
| Type check | `npx tsc -b` |
| Lint | `npx oxlint` (or `npx oxlint src`) |
| Tests (targeted) | `npx vitest run <files>`, for example `npx vitest run src/engine/skills.contract.test.ts src/content` |
| Tests (full) | `npx vitest run --testTimeout=180000 --hookTimeout=60000`. 218 test files in the working tree on Dec 6, after the second Dec 6 round (216 at `1aa0fe1`, 211 at `6074cbe`, 170 at `64c56f9`, 160 at `ddd525e`, whose full run section 0 counts), 4 to 20 min or more on this loaded machine, so **always run it in the background.** |
| Check a commit | `bash site/scripts/check-committed.sh` from the repo root (`REF=<commit>`, `-- <paths>`). It runs tsc, oxlint and vitest in a throwaway worktree. Smoke-tested Nov 14 (1 file, 3 tests); it cleans up after itself. |
| Lengths | `npx tsx scripts/measure-assessments.ts` (about 10-20 s) |
| Assessment facts | `npx tsx scripts/assessment-facts.ts` writes `src/content/assessmentFacts.generated.ts`, the unit test and exam numbers the pages show (5.6); `--check` only checks (exit 1 when stale). Run it after changing a lesson's practice, a skill's generator or `engine/assessments.ts`, and commit the file; `src/content/assessmentFacts.test.ts` fails until it matches and prints this command. A lesson published from the dashboard has no practice and needs no run. |
| Build | `npm run build` (`tsc -b && vite build`); `npm start` serves production on 8787 |
| Publish | `bash site/scripts/publish-committed.sh [--dry-run] [<commit>]` from the repo root (section 7). The Nov 14 dry run rebuilt the live site byte for byte. |

### 5.4 Flags and config (`site/src/config.ts`)

- **Static build switch:** `STATIC_SITE` is true when `VITE_STATIC_SITE=1`. It is guarded with `typeof import.meta.env !== 'undefined'` so Node scripts can import content.
- **`FEATURES`:**
  - `accounts: !STATIC_SITE || API_ORIGIN !== ''` (account menu, sync, account strip, account settings; on the live site through the API host since Nov 16);
  - `reports: !STATIC_SITE` ("Report a mistake"; off on the live site by the owner's Nov 16 decision, section 3);
  - `universityCourses: false` (unused);
  - `focusModeRoutes` (hide the mobile tab bar).
- **Static video:** `content/index.ts` swaps every `video.src` for its 720p `srcSd` on the static build.
- **Text constants:** `SITE_NAME 'Tangent'`, `TAGLINE 'Calculus & Vectors, the Ontario way'`, `REGION_LINE 'Built for Ontario high-school students'`, `CONTACT` email, `DEFAULT_COURSE_SLUG 'calculus-and-vectors'`.
- **localStorage keys:**
  - `tangent.progress.v1` (all progress);
  - `tangent.assessment.v1.<key>` (a test in progress; a just-finished test's results go under the same key in sessionStorage, below);
  - `tangent.notes.v1`;
  - `tangent.video.*` (rate, captions, volume, muted, quality). `tangent.video.muted` is `on` while a mute made with the Mute button or the m key holds, so a reload and the next lesson keep it; it is applied only where the player shows its Mute button (players 448 px and wider), so a phone, which has no mute control, starts with sound. The volume slider still saves its mute as level 0, and a level above 0 ends a saved mute (`components/video/prefs.ts`);
  - `tangent.theme`, `tangent.motion`, `tangent.streak.hidden`, `tangent.progress.tab`;
  - `tangent.account*` (wherever accounts are on) and `tangent.report.queue` (server build).
- **sessionStorage keys (one browser tab each):**
  - `tangent.assessment.v1.<key>`: a finished test's results, shown again only on a reload of the test page (or a phone restoring a discarded tab there; `isReloadOfThisPage` in `components/assessment/storage.ts`), dropped on any other return;
  - `tangent.lessonTab.v1` (Dec 2026): the lesson tab, Notes or Transcript, each history entry had open, the newest 40, so Back reopens it (`pages/lessonHistory.ts`);
  - `tangent.chunkReload` (Dec 2026): when this tab last reloaded itself for a missing chunk (below);
  - `tangent.stats.tab`: this tab's arrival was counted (`docs/ANALYTICS.md`);
  - `tangent.stats.beat` (Dec 2026): when this tab last sent its "on the site now" beat, written as a page leaves (`pagehide`) and taken back by the next page in the tab, or by a page kept in memory that Back or Forward shows again (it waits up to 2 s for it, `RESTORE_WAIT_MS`), so a reload, another full load or a Back does not beat again within 2 minutes; never sent (`lib/stats/runtime.ts`, `docs/ANALYTICS.md`).
- **Loading pages (Dec 2026):** every route's page loads through `lazyRoute` (`components/layout/lazyRoute.ts`), not `React.lazy`. A page whose code didn't load (offline, mostly) shows "This page couldn’t load." with "Check your connection, then try again." (`RouteError`; a real crash keeps the "Something went wrong" screen and is the only kind the anonymous counts call a crash). Try again reloads the page as soon as a no-store request to the same address answers; with no connection it stays busy for at least 0.4 s, even when the browser already knows it is offline, so its spinner always shows (`checkConnection`, `TRY_AGAIN_MIN_MS` in `lazyRoute.ts`), then says "Still no connection. Try again once you’re back online." On a repeat press that line empties while it checks, so a screen reader hears it again, but keeps its exact height (`heldHeight` in `RouteError.tsx`, read with `getBoundingClientRect`, since the line's height is fractional), so the footer below doesn't move. The next visit to a failed route loads the page afresh, never in place, because Vite fetches each chunk and stylesheet a page needs only once per page load. When a deploy removed the chunks an open tab needs (`vite:preloadError`), the page reloads itself once, only when the server answers, never on `/admin`, and at most once in 5 minutes (`RELOAD_GAP_MS`), so a build missing a chunk never loops. While the first chunk loads, `index.html` shows "Loading Tangent…" in `#root` after 0.6 s (hidden without JavaScript), and a route's fallback is a full screen tall (`.page-loading`, 100dvh), so the footer no longer jumps.

### 5.5 Content model and address scheme

- **`content/index.ts` builds the published view.** `publishedCourse()` keeps only `ready` lessons and drops units with none. Every page, nextStep and the assessments use it.
- **`course.ts` is the full plan,** including the `soon(unit, slug, title, summary, {extension})` entries.
- **Lesson shape:** `id`, `slug`, `title`, `summary`, `status`, `video` (`src`, `srcSd`, `poster`, `captions`, `durationSec`, `chapters[{t,title}]`, `callouts[{t,until,kind:'correction'|'key-step'|'title',text}]`), `skills`, `heldBackSkills`, `practice {items, targetMinutes: 20}`, `extension`, `goals`, `notesDoc`.
- **notesDoc block kinds:** section, text (`[[word]]` marks a blank on the blank printable), rule, remember, example (steps `{math, why}` and the final-video time `t`), check, ponder. Each block has a stable id.
- **Addresses use slugs only:** `lessonKey`/`lessonIdFromKey`, `unitKey`, `courseKey`, `skillKey` (the last segment of the skill id). `paths` in `courseHelpers.ts` builds every link. An old id in an address (an old shared link) still opens its page, which then moves to the slug address with the history entry replaced (`useSlugRedirect` in `pages/slugRedirect.ts`; section 3, Redirects; `slugRedirect.test.ts` also checks every address the site builds is left alone, so nothing loops). `urlKeys.test.ts` checks that no link `paths` builds contains the id of any course in the registry (a course id is its course code, and every internal id starts with it, so a second course is covered the day it is added), and that pages and components build route addresses only through `paths`.
- **Lesson numbers** shown on the site are "unit.position among published lessons" (`courseHelpers.lessonNumber`).

### 5.6 Engine (`site/src/engine/`)

- **Generation:**
  - A skill is `{id, title, lessonId, misconceptionIds, generate(rng, opts)}`.
  - A problem is regenerated deterministically from `{skillId, seed, difficulty 1|2|3, targetMisconception}`.
  - A `Problem` has a stem, parts with answers, misconceptions (with `wrongAnswer`) and steps in the video's method, plus hint, video link, `estSeconds`, `category` (KU/APP/TH/COM), `marks`, and `meta` (SymPy facts).
  - Code: `generate.ts`, `rng.ts` (splitmix32); helpers in `author.ts` and `fmt.ts`.
  - **Screen-only typing tips (Dec 2026):** `Problem.tip` and `ProblemPart.tip` say how to type an answer in the box (Unit 3's ln tip, the first-principles part tip). `ProblemCard` shows them under the stem or inside the part's prompt; nothing prints them. Stems and part prompts print on paper as they are, so they carry no typing instructions (`content/mcv4u/skills/studentText.test.ts` checks that, and that every sentence of every skill's text starts with a capital).
  - **`ExpressionAnswer.displayLatex` (Dec 2026):** the answer as shown (feedback, results, worksheet answers) when the question asks for another form than `latex`, such as the tangent line in standard form. It is shown with no prefix; the checker always compares with `latex`.
  - **Checking a candidate without the checker (Dec 2026):** the four Unit 3 lessons' generators keep only candidates whose answer the checker accepts and whose planted wrong answers it names (`firstSound` in `derivative-of-b-to-the-x.ts`). That uses `engine/sound.ts`, which reads only the LaTeX the generators write, the way the parser does, at the checker's own sample points and tolerance (`samples.ts`), so no skill file pulls the checker or the parser into the course bundle. `sound.test.ts` holds it to `checkPart` (the same verdict over many seeds, every target and parts broken on purpose) and fails if a skill imports `engine/check`, `api`, `parse`, `powerReadings`, `lnReadings` or `latex/`.
- **Checking:**
  - `check.ts`: numeric answers within 1e-6; expressions compared at sample points seeded by the answer's LaTeX (`samples.ts`: up to 32 points in `sampleRange`; those of the first 8 where both sides are finite, then later points only until at least 4 are), each within 1e-6 (relative above 1).
  - **Rereads (only when the answer as typed is wrong and matches no mistake):** powers the box ended early or late (`powerReadings.ts`, `PartResult.readAs`; 4.1, Unit 3), and since Dec 2026 `\ln n(…)` read the course's way, as (ln n)(…) (`lnReadings.ts`, `PartResult.lnReadAs`), since the parser reads ln(n·(…)) (its deliberate difference 2). A reading equal to the answer marks it right; one equal to a misconception's wrong answer names that mistake. The feedback then says how it read the answer (`readNote` in `components/problem/messages.ts`, for example "We read your answer as 3 ln(7)(7^(3x+2)): ln 7 times the bracket after it, the way the lessons write it.", typeset; one note when both rereads were needed). An answer right as typed is never reread.
  - It matches the misconception's `wrongAnswer` first, then generic mistakes: rounding, sign, factor, partial set, wrong order.
  - The parser is our own (`parse.ts`, then `latex/parser.ts` and `evaluate.ts`). Its deliberate differences from the Compute Engine are listed at the top of `latex/parser.ts`. **Difference 7 (Dec 2026):** MathLive writes a one-digit script without braces, so an unbraced `\log` base is one digit, as in TeX: `\log_54x`, which the box sends for log₅ 4x, is log base 5 of 4x (it was read as base 54, so right answers were marked wrong: the one high finding of Dec 5). Digits in a power that run into another power end after one digit: `x^22^{x}` is x²·2ˣ (it was refused).
  - **Known quirks:**
    - `\ln 3(...)` still parses as ln(3·(...)); the ln reread above covers answers typed that way, and the Unit 3 questions keep their screen-only tip.
    - Answer-box labels can't contain nested brackets like "f′(g(x)) =", so the prompt names the expression instead.
- **Sessions:**
  - `session.ts` `buildPracticeSet` fits a set to 80-125% of `targetMinutes`, ordered by difficulty and round-robin across skills, with no repeats.
  - `buildReviewSet` picks mistakes first, then skills due for review, then the weakest skills.
  - No builder asks a held-back skill (`heldBack.ts`: `isAskableSkill`, and `reviewDueSkills` for review's due items, which a count of what review will ask should use too).
- **Tests that guard the engine:**
  - `skills.contract.test.ts` runs every registered skill × 3 difficulties × 150 seeds × each misconception. It checks determinism, that the correct answer is accepted, that each wrong answer is matched to its misconception, and KaTeX rendering.
  - `latex/differential.test.ts` compares our parser to Compute Engine, with documented improvements (`bare-log` and others).
  - Since Dec 2026: `engine/mathlive.sweep.test.ts` types every answer and wrong answer of the four log lessons the way MathLive sends them (unbraced one-digit scripts) and expects the answer key's verdict; `engine/finalLines.test.ts` types every skill's last ∴ line of its worked solution back into its own checker, which must mark it right with no reread; `engine/lnReadings.test.ts` and `engine/sound.test.ts`.
- **`assessments.ts`:** see 4.2. Don't change it casually; `docs/LESSON_BUILD.md` forbids lesson agents from editing it.
- **Precomputed assessment facts (Dec 2026):** the home page, the unit page, every lesson page and the header's Up next show each unit test's and the exam's numbers (questions, minutes, marks, and each exam part's) from `src/content/assessmentFacts.generated.ts`, read through `content/assessmentFacts.ts` (`unitTestFacts`, `examFacts`; `assessmentInfo.ts` and `lesson/unitTest.ts` keep their signatures), instead of planning the test while they render (for one render of the home rows the old code generated 1,458 questions). Each stored plan has a key of what it was planned from: the covered skills in order with their lesson and unit, the target time and the authored extras. A unit or course whose key differs (changed practice, a test fixture) is planned by the engine as before, so the numbers shown are always the engine's. The rest of a blueprint (lessons covered, the partly-recorded flag, exam part titles) is built from the content as it renders, so a dashboard lesson, which has no practice, never makes the file stale, and a unit with nothing to plan gets no entry. A generator change that moves `estSeconds` or marks keeps the key, so regenerate after any practice or generator change (5.3); `assessmentFacts.test.ts` replans with the engine and fails with the command. The unit test and exam pages themselves still plan on render (11.2).
- **Showing maths (Dec 2026, `components/math/`):**
  - `Tex` lives in `Tex.tsx` (`MathText` re-exports it). Inline layout is shared by `MathText` and the lesson notes (`renderInline.tsx`): inline maths with text right against it ("$x$.", "($m$),") is tied to that text (`tg-tex-tie`, no-wrap), and since Dec 6 every such formula is (`canTie` and its 14-symbol limit are gone). Inside the tie the formula keeps KaTeX's own line breaks after a top-level operator or relation such as + or = (`math-text.css`: the tie's `.tg-tex` wraps, and its last KaTeX box is inline, so that box's no-wrap holds a full stop, comma or closing bracket after it), so a long formula wraps in a phone's column (the implicit differentiation worksheet's Q3 at 320 px) and never leaves its full stop alone. KaTeX breaks an inline formula only after a top-level binary operator or relation (+, −, ×, =, < and the like), never inside `\left...\right` or `\text`, so since the second Dec 6 round first principles' inline limits of a bracket in a sentence use plain brackets (`limOf` in `first-principles.ts`; display lines keep `\left( \right)`), and a related-rates given that is a phrase is written in words, not in `\text` (`givensStep` in `related-rates-common.ts` takes LaTeX or `{ words }`: "the top is 24 m across", "car B leaves half an hour later"), so both wrap in a worksheet solution's column at 320 px (`related-rates-common.test.ts`, "the givens fit a phone’s column"; `first-principles.test.ts`). A short tied formula at the end of a line may now split after a top-level sign such as = or + ("V =" / "πr²h,"), as untied formulas always did (`6074cbe` held these whole). Inside a place that keeps to one line (a `truncate`, `whitespace-nowrap` or `text-nowrap` ancestor, such as the admin's mistake bars) the tie stays on one line as KaTeX draws it, and a list that holds its formulas whole on purpose (the Review page's mistakes, `[&_.katex]:whitespace-nowrap`) still does. **Known limits (low):** the tie always holds a full stop, comma or closing bracket after the formula and a bracket before it, but a trailing hyphen or letters ("-intercept", "s") only after a plain glyph: after a formula ending in a power, root or fraction they may wrap to the next line on their own (no content has that shape today; a word joiner, U+2060, between the two in `renderInline.tsx` would hold it). And an underline set on an ancestor draws under the formula's last box only (hovering a Mistakes row on My progress).
  - Wide maths that scrolls sideways fades at its right edge while more is hidden (`scrollCue.ts`, `scroll-cue.css`, `data-scroll-cue`): a colourless mask, so both themes; at once with reduced motion; never printed.
  - The answer box's loading placeholder and its plain-text fallback have the field's own height (`.tg-math-standin`: 3.75rem, 3rem for the small size), so nothing shifts when MathLive arrives. The math keyboard's keys are 44 px tall and its Math and abc tabs 44 by 44 px at MathLive's phone sizes (`math-input.css`). The Math layer's first row is x, y, h, π, e (second Dec 6 round): h, which first principles' typed answers use, has its own key where t was, and t is a long press on x with a, b, k, n, r and θ (`keyboard.ts`); `mathInputSize.test.ts` checks that every variable a typed answer uses (x, y and h) has a key of its own. Its log key (Dec 6) opens a base slot, as typing "log" does (it inserts `\log_{#?}#?`: log, 7, right arrow, x gives `\log_7x`); a long press gives log base 10 or a plain log, bracketed like ln (`keyboard.ts`). Known limit (low): unlike the other function keys, it replaces a selection in the box instead of wrapping it (select, then log: rare; `\log_{#?}#0` would keep the selection, but with no bracket).
  - Spoken maths has no space just inside brackets, and punctuation sits against the word before it (`speech.ts`). An answer box's label says its prefix in words with `texToSpeech` ("Answer for d squared y over dx squared equals, part (b)", `AnswerInput.tsx`; `format.ts`'s `latexToSpeech` is gone). `MathText`'s `spoken` option is for maths inside a name the browser builds from the content (a button, a heading): with maths in the text, the shown text is `aria-hidden` and an `sr-only` span reads its `mathTextToSpeech` words (the Mistakes log's row headlines in `MistakeCard`, and the admin's `MistakeLabel`). **Fractions and roots (second Dec 6 round):** a fraction reads "a over b" only when its top and bottom are each one number, letter or constant (squared or cubed at most), a `\text` word or a Leibniz part (dy, d squared y, dx squared); any other fraction, and any fraction with a power straight after it, reads "the fraction N over D, end fraction", and a factor straight after a fraction adds ", times": `\frac{5}{2\sqrt{x^{5}}}` is "the fraction 5 over 2 square root of x to the power 5, end fraction" and `\frac{5}{2}\sqrt{x^{5}}` is "5 over 2, times square root of x to the power 5" (two choices of this shape read the same before, on a Power Rule notation question). d/dx and d²/dx² are operators ("d over dx of (...)"), and a root with an index is read by it ("cube root of", "fifth root of", "nth root of"). `content/mcv4u/skills/spokenChoices.test.ts` checks that no two choices of any practice question or Notes quick check are read with the same words. Spoken powers outside a fraction, and the inside of a root, still never say where they end (11.2, item 7).

### 5.7 Progress, mastery and nextStep

- **Store:** `lib/progress/store.ts` is local-first. Writes are coalesced at 200 ms. Videos count as complete at 90% watched. Up to 3,000 attempts are kept, with older history folded into a baseline.
- **The days a video was played on (Dec 2026):** each video record keeps `days`, every local day it was played on with the last time and the seconds played that day (`VideoProgress.days`, `lib/progress/videoDays.ts`, the newest 1,000), so My progress's Days active and the activity log keep a day spent only watching after the same video plays again later. A merge unions the days (a day both copies have keeps the larger seconds). A record saved before Dec 2026, or by an older version of the app, has no days: it reads as played on the day of its last update, its seconds a running total marked `total`, whose own share is only what the days before it don't already count, so a merge never counts a minute twice. The days are in the progress fingerprint, so each signed-in device uploads once on its first sync after the release. The account facts read them too (`server/accountFacts.ts`, `docs/ANALYTICS.md` section 7).
- **First visit:** each browser notes its own first visit (`preferences.ts`). Sync copies the earliest into the progress (`ProgressState.firstVisit`; a merge keeps the earlier one, and the API keeps the field, `server/progress.ts`), so every device signed into an account starts its Days active calendar on the same day. The calendar starts at the earliest of that, this browser's first visit and the first answer or video. The first visit rides along with the next upload of real progress, never alone (it is not in the fingerprint). The live API (`4f469d0`) predates the field and drops it, so until this server code is deployed each device keeps its own first visit.
- **A practice set's bonus question (Dec 2026):** its answer is saved with the set's session id but not as one of the set's answers (`recordAttempt(a, { bonus: true })`), so a missed bonus leaves the score as it was and a redeemed set saves n of n, as the summary said; review and the mistakes log count the answer like any other. Skills still count a redeemed bonus answer in its kind's end-of-set tally (`endOfSessionAttempts` in `mastery.ts`), so a kind asked once, missed and redeemed ends the set 2 of 2 (Proficient), as before; a missed bonus answer never counts. Practice sets started by this version have session ids that begin `p2-` (`BONUS_APART_PREFIX` in `store.ts`: the id is the one part of a session every copy keeps, even an older tab's). A finished practice set without it was saved the old way and is read the new way on load, from another tab and on `replaceProgress` (`settleBonusAnswers`), skills replayed when a set changes, so a level may shift once on the first load. An old redeemed set is read the new way only when it asked the missed kind at least twice; otherwise it stays as saved (its score is already 100 %; only its old "8/9" count shows), so no level it reached can drop, even in a tab still on the old version. Known false positive, old sets only: a set that ended with two misses of the same kind and difficulty, and so had no bonus, reads as a missed bonus; only the balloon lesson can give one (Q6 and Q8: 6 of 8 reads 6 of 7). The account facts on the server read stored sets, so an old copy there reads the old way until a settled copy is uploaded (Sync, below).
- **Leaving a set (Dec 2026):** a practice or review set with every question answered is finished when the learner leaves it, by a link, Back, a reload or closing the tab, also at the bonus offer (`components/problem/leaveSet.ts`): the page going away (`pagehide`) finishes it and saves at once, and leaving to another page of the app finishes the progress session. A set left with a question unanswered stays unfinished (its answers still count).
- **Days active month names:** each month's name sits over its own run of weeks (`calendarGrid.ts` `monthSpans`) and shows only where it fits, never cut short or past the grid's right edge; like GitHub, the current month's is left out while it has a single week, on all but the widest screens.
- **Mastery levels** (`mastery.ts`): Attempted, Familiar, Proficient, Mastered.
  - **Practice:** at least 70% gives at least Familiar; 100% with at least 2 questions gives at least Proficient. Practice never lowers a level and never gives Mastered. One miss redeemed by the bonus question counts as 100%, and the redeemed bonus answer joins its kind's tally (above).
  - **Timed test or exam:** all correct on a skill moves it up a level (up to Mastered); all wrong moves it down; a split changes nothing.
  - **Challenge (removed Nov 28; old saved challenge sets still replay by this rule):** 2 of 2 up one level (**may reach Mastered**), 0 of 2 down, 1 of 2 no change. The PARITY_PLAN default had capped challenges at Proficient. They were uncapped; the owner never confirmed (11.1 #8).
  - **Spaced review** at 1, 7 and 21 days.
- **Ontario levels:** R below 50, Level 1 50-59, Level 2 60-69, Level 3 70-79, Level 4 80+.
- **nextStep** (`lib/nextStep.ts`):
  1. Video (if under 90% watched), then Practice. A lesson is done at 70% or more on a full set, or 2 finished sets, or all skills Proficient.
  2. Then the unit test, until a timed attempt scores 70% or more or 2 are finished.
  3. Then the next unit, then the exam (never a challenge or a skill since Nov 28).
  4. It returns null for a brand-new visitor.
- The lesson page uses `practiceStepFor` instead, so it always offers that lesson's practice. After a set, its Up next reads "Best N% · try a new set" at 70% or more and "Best N% · aim for 70% on a new set" below (`retryMeta`, Dec 2026: it no longer asks for 70% from a learner already past it).
- **Sync** (`sync.ts`, wherever accounts are on): a 3 s debounced push, merge on a 409 conflict, pull on focus. Each push carries this browser's first visit (the earliest is kept). When a merge differs from this device's copy, `replaceProgress` takes it (and reads old bonus sets the new way), and since Dec 2026 that settled copy is what is uploaded and fingerprinted, so the server's copy is settled too and the fingerprints match.
- **Sign out and reset (Dec 2026):** every Sign out on the site (the header's account menu, Account, Settings) first makes one last upload (`uploadBeforeSignOut` in `sync.ts`, at most 4 s, `SIGN_OUT_FLUSH_MS`). If that didn't reach the account (offline, a server error, no answer in time), nothing is signed out yet: "Sign out now?" asks (`SignOutConfirm`, the site's ConfirmDialog, focus on "Stay signed in"; "Sign out anyway" signs out and keeps the progress on this device, and the next sign-in here merges it into the account). The admin upload guard (`canSignOut`, 5.8) runs only after that, just before signing out (`components/account/useSignOutFlow.ts`). Settings › Your data › Reset, signed in, does the same upload first (`components/progress/resetFlow.ts`): synced, it signs out and then clears this device; not synced, it asks "Reset progress now?" ("Some of your progress hasn’t reached your account yet. If you reset now, you’ll lose it."; Cancel focused, or "Reset anyway"); if the session ended or changed meanwhile, nothing is reset and a toast says "You were signed out, so nothing was reset. Your progress is still on this device." Signed out, Reset clears this device as before, with no request. The admin dashboard's own sign-outs don't ask yet (11.2).

### 5.8 Server (`site/server/`, live at https://api.stayonthetangent.ca since Nov 16)

- **Where it runs:** one free Oracle Cloud VM (Toronto, `VM.Standard.E2.1.Micro`, 1 GB memory plus 2 GB swap, Ubuntu 24.04, public IP 40.233.105.205) behind Caddy. The kit, the deploy and rollback commands and the free-tier caveats are in `site/ops/oracle-vm/README.md`. The static site stays on GitHub Pages and calls the API cross-origin (`VITE_API_ORIGIN`, set by `deploy-pages.mjs` from `PAGES_API_ORIGIN`).
- **Routes:** `/api/health`, `/api/auth/signup|login|logout|change-password|delete-account`, `/api/me`, `GET`/`PUT /api/progress` (optimistic concurrency, 409), `POST /api/reports`, admin `GET /api/reports` (needs `ADMIN_TOKEN`, not set live), `/media` with Range support. Phase C added `/api/admin/*` (accounts on `ADMIN_USERNAMES`) and `/api/worker/*` (Bearer `WORKER_TOKEN`), both 404 while their setting is empty. **The dashboard moved onto the site (owner requests, Nov 17; live Nov 19 in `b3b1401`):** it is a full-screen page of the site at `https://stayonthetangent.ca/admin` (a top-level route outside the site layout), signed in with the site's own account, whose menu shows "Admin dashboard" to an admin. Both the site's page (`src/pages/AdminPage.tsx`) and the API host's own build (`src/admin/AdminApp.tsx`) use one router-free shell, `src/admin/AdminShell.tsx` with `AdminSidebar.tsx` and the rules in `shell.ts`: a sidebar (Dashboard, Jobs with the count ready for review in a white pill, New lesson, Replace a video, Analytics, View site, Hide/Show as a double chevron that turns with the sidebar; collapsed, an icon rail with no labels and no count, each icon named and tooltipped with its label and the count in words; from 768 px up it pushes the content and remembers its state in `tangent.admin.sidebar`, below that it starts as an icon rail and opens over the page), a header (section title and subtitle, a bell while a job is ready for review or failed, the light/dark switch, an account menu with View site and Sign out) and one jobs poll (`useJobsSummary.ts`). The default hash route `#/` is the Dashboard home (`src/admin/home/`): visitors today, on the site now, accounts, waiting for review, recent jobs, 7-day finish rates and the most opened lessons, all from the analytics report, the live count and the jobs list (since Dec 2026 laid out as the owner's template: stat cards with icon tiles and trend arrows only where the data gives a direction, three columns from 1024 px; `docs/REDESIGN.md` section 6, "Admin home"). `GET /api/me` (and sign-in) add `admin: true` for an account that passes the admin gate exactly (listed, and made before its name was first listed). The admin gate takes `Sec-Fetch-Site` same-origin or same-site (refusing cross-site and none), and with `ADMIN_SITE_URL=https://stayonthetangent.ca/admin` in `tangent.service` the old `https://api.stayonthetangent.ca/admin` redirects (302) there; without it (local dev) the API host still serves `dist-admin/` at `/admin`. That redirect has been on since Nov 19 (released in this order: deploy the API, publish the site, then `deploy.sh --setup` for the unit; `site/ops/oracle-vm/README.md`, "The admin dashboard on the site").
- **Since Nov 25 (`bdff3c8`):**
  - **Session ends mid-use:** when an admin call answers 401, the dashboard stays mounted under a "Your session ended" sign-in prompt, so unsaved edits survive. The same admin signing in again carries on; another account or a non-admin gets the usual gates. The rules are `heldOutcome`/`adminPageView` in `src/admin/access.ts`.
  - **Account checks:** `GET /api/me` and `GET /api/admin/me` run side by side, so a hung host costs one timeout, not two (`checkHostAuth` for the API host's build). A not-admin answer clears the saved account's `admin` flag (`setAccountAdmin` in `sync.ts`), so the menu drops "Admin dashboard" without a reload.
  - **Sign out during an upload:** every site sign-out control (header menu, Account, Settings, the data controls) asks first and pauses a running upload through `src/lib/signOutGuard.ts`, which `currentUpload.ts` registers with when the admin code loads; the site bundle imports no admin code. A pause during "Starting" is honoured once the upload exists. A saved upload the server already finished is cleared when the dashboard opens (`checkSaved`). Since Dec 2026 the guard asks only once a sign-out really goes ahead: after the final progress upload or "Sign out anyway" (header menu, Account, Settings), and after the reset's own upload or question (the data controls; 5.7), so an admin who stays signed in is never asked to pause an upload.
  - **Charts:** axis labels are picked from each chart's measured width (`fitTicks` in `chartMath.ts`), and tooltips are placed inside the plot (`tipLeft`).
- **Since the evening of Nov 25 (`3434537`):**
  - **Sign-out and the "Uploaded" notice:** `addSignOutGuard(check, signingOut)` in `signOutGuard.ts` takes a second function that runs only once every check agreed; `currentUpload.ts` uses it to pause a running upload and call `signedOut()`, which clears the "Uploaded" notice. The dashboard's own sign-outs call `readyToSignOut()`, which is now just `canSignOut()`, so both paths ask once. An upload whose final check finishes after a sign-out shows only a neutral note pointing to Jobs (phase `queuedAfterSignOut`). A sign-out in another tab of the site (the `tangent.account` key removed) clears the notice too.
  - **Session-ended card:** `SessionEndedCard` goes in `AdminShell`'s `card` slot, at the end of the content column, so the open phone sidebar makes it inert; the dialog (`SessionEndedPrompt`) stays beside the shell.
  - **API host's own build (local dev only):** `admin.html` has the same pre-paint theme script as `index.html`, and `adminDashboardStatic` sends its own CSP: that script's hash from the built `dist-admin/admin.html`, and the site and media hosts (`DASHBOARD_MEDIA_ORIGINS`) in `media-src`/`img-src` for the re-timing player. Every other response keeps the app's header.
- **Analytics (Nov 17, 2.3 #5):** `POST /api/stats` takes the anonymous counts: `text/plain`, no cookie, mounted before the CSRF guard and the session with its own Origin, type and size checks; bots, GPC and DNT get a 204 and nothing is counted. Counts are written every 60 s to `stats_daily` (kept 400 days) and `stats_total`, with per-day and total caps. The admin analytics routes `GET /api/admin/analytics`, `/api/admin/analytics/live` and `/api/admin/analytics/series` sit behind the admin gate (the live report also carries `startedAt`, when this server began counting beats: they live in memory, so the 15-minute strip's minutes before it are zeros that only mean nothing was counted yet, and the dashboard home's "On the site now" shows a trend only from minutes after it); the report is cached 60 s and leaves admins' accounts out. Account facts (`account_facts`, one small summary per account) are built on each save and by an hourly backfill. Before a report is sent, a score, level or mastery spread with any group under 5 is hidden whole (account spreads as `null`, anonymous ones as one `[metric, key, -1, n]` row), and the series route answers `400 invalid_metric` for those metrics. Account ids must match `ID_RE`; each account keeps at most 400 lessons, 600 skills, 60 units, 10 courses and 200 mistakes, and the report at most 5,000 ids of each kind.
- **Replacing a live lesson's video (Nov 17):** `POST /api/admin/uploads` with `replaces`, `GET /api/admin/jobs/:id/retime`, and the new answers `stale_base`, `retime_incomplete` and `already_live`.
- **Docs:** `site/server/README.md` (every route, setting and limit, "Usage counts" included), `docs/ANALYTICS.md` (every analytics figure, its source, what is hidden and how long it is kept), `docs/REUPLOAD.md` (replacing a live lesson's video, end to end).
- **Admins:** `ADMIN_USERNAMES` (in `/etc/tangent/tangent.env`, root-only) lists only the owner's admin account since Nov 28 (the teacher's name, which never had an account, was taken off the list and out of `admin_names` at the owner's request after a backup; a pre-change copy of the env file sits next to it). An account counts only if it existed before its name was first listed, so a listed name nobody holds can't be claimed by signing up. To add an admin later: they sign up first, then list the name and run the `admin-relist.ts` one-liner in the VM README.
- **CORS and CSRF:** `CORS_ORIGINS=https://stayonthetangent.ca,https://preview.stayonthetangent.ca` (the site, and since Nov 26 the review copy, which uses the live API; section 0, API host row); other origins get no CORS headers and a 403 on any write. Admin paths carry CORS for those origins too (the dashboard is a page of the site), preflights for its JSON and chunk `PUT`s included; worker paths never do. **Security note:** the admin API trusts requests from both origins, so both sites must stay free of injectable HTML (they are: no user-generated HTML is ever rendered); anything that could run script there could act as a signed-in admin.
- **Sessions and passwords:** cookie `tg_session` (httpOnly, Secure, SameSite=Lax: the site and `api.` are the same site, so it still goes along; 30 days sliding); scrypt N=16384. A password is 6 to 200 characters, counted in code points (`isValidPassword`, else 400 `weak_password`); since Dec 2026 the site checks the same limits first and says "Use 200 characters or fewer." without a request (client-only code `password_too_long`, `lib/progress/accountErrors.ts`).
- **Error codes (Dec 2026; on the API host after its next deploy):** the central error handler gives an error no route answered itself a code that matches its status (`clientErrorCode` in `server/http.ts`): 403 `forbidden` (a static path climbing out of its folder), 412 `precondition_failed`, 415 `unsupported_media_type` (a charset or Content-Encoding the parser doesn't take), 400 `invalid_body` (a body that couldn't be read, cut short or not decompressing), and `bad_request` only for any other 4xx; `invalid_json`, `payload_too_large`, `not_found`, `range_not_satisfiable` and 500 `server_error` as before. Every JSON route reads its body with `jsonBody(limit)` from `http.ts`, never `express.json` itself (`http.test.ts` checks). No client reads `bad_request`, so old and new clients work with either server; the live API (`4f469d0`) still answers `bad_request` in those cases. `site/server/README.md` has the table, `GET /api/admin/me` and `POST /api/admin/uploads/:id/cancel`.
- **Rate limits:** sign-in 10 failures per username per IP in 10 min (since Dec 6 each try is counted before the password check, so tries sent at the same time count too; while locked even the right password gets 429; a right password under the limit signs in and clears the count; there is no per-IP ceiling across usernames, by design, 11.1 #16); sign-ups 300 per IP and 1,000 overall per hour (since Dec 6 counted once the name is free, before the password is hashed, so sign-ups sent at the same time count too); reports 20 per IP per hour; usage counts 6,000 requests per IP and 60,000 overall per hour; 10 bad worker tokens (or `ADMIN_TOKEN` tries on `GET /api/reports`) per IP in 10 min, then 429. Every per-IP limit keys on a daily-rotating HMAC of the IP, never the IP itself, and counts today's and yesterday's key together (`ipLockout` in `server/reports.ts`), so a limit or a lockout holds across 00:00 UTC, when the key changes; `Retry-After` says when enough of those hits expire (on the sign-in and sign-up 429s too since Dec 6; the overall sign-up ceiling's says when its hour ends).
- **Database:** `/var/lib/tangent/tangent.db` on the VM, backed up nightly at 3:30 am Toronto time (`VACUUM INTO`, keeps 14); `pull-backup.sh` copies the newest to the laptop. Schema changes are additive only (Nov 17 added `job_replacements`, `stats_daily`, `stats_total` and `account_facts`).
- **Progress body limit:** `PROGRESS_BODY_LIMIT = '4mb'` (a full 3,000-answer history measured about 2.6 MB).
- **Stored progress fields:** `PUT /api/progress` keeps only the fields the client reads (`sanitizeProgressState` in `server/progress.ts`): `schemaVersion`, `deviceId`, `updatedAt`, `videos` (with each video's played `days`), `attempts`, `sessions`, `skills`, `baseline` and, since Dec 2026, `firstVisit` (a positive finite number; anything else is left out). A new client field must be added there, or the first sync drops it.

---

## 6. Video pipeline and footage

### 6.1 Scripts (`media/pipeline/`)

| Script | What it does |
|---|---|
| `ingest.py` | **Reads** `expected_clips.json` and scans Downloads (2 levels deep) for zips or loose videos.<br>**Matches clips by exact byte size,** because Drive renames same-named files differently in each zip.<br>**Files** each clip as `highschool calc videos/<dir>/<stem>_<bytes//1,000,000>MB<ext>`, then runs prep and transcribe.<br>**Run it without `--once`:** a file is taken only once its size is the same on two polls, so a single `--once` pass extracts nothing. It polls every 15 s and exits with "ALL N CLIPS TRANSCRIBED".<br>**A video the manifest doesn't list** (in a footage zip, and not filed yet) gets a `NOT IN MANIFEST <zip>: <file> (<bytes>)` line and is not filed (since `8ecb336`); read those lines. Its "FOUND <zip>: N new clip(s)" line counts only manifest matches. |
| `prep.py <video>` | Writes `media/work/<clip_id>/`: probe.json, audio.wav (16 kHz mono), silence.json, frames every 5 s, and contact sheets. The clip id is the sanitized stem plus `_<bytes//1e6>MB`. |
| `transcribe.py <clip_id>\|all` | faster-whisper large-v3-turbo on the GPU (float16; CPU int8 fallback) with word timestamps. Skips clips that already have a transcript. |
| `align.py` | Finds overlapping and repeated word runs (last run Nov 4, first batch only). |
| `verify_cuts.py <edl> [--snap \| --rendered]` | Reports cuts that land inside a word, snaps cuts into pauses, or re-transcribes the render (since Dec 6 with `transcribe.py`'s voice filter, VAD: `vad_filter`, `min_silence_duration_ms` 700) and compares it; an edit with no words is not compared (`ratio` null, `noSpeech` true, and the job page says "No speech found in the recording: ..."). |
| `render.py <edl> [--preview]` | **Renders** 1080p30 with h264_nvenc, cleaned audio (highpass, denoise, loudnorm −16 LUFS) and 30 ms fades.<br>**Writes** `site/media/videos/<id>.mp4`, the poster, the `.vtt` captions (in Canadian spelling: `WORD_FIXES` turns Whisper's US forms, the ones `site/src/spelling.test.ts` bans, into Canadian ones, whole words only) and `media/edl/<id>.render.json` (source-to-final time map).<br>**Cue times (Dec 2026):** a cue ends 0.15 s after its last word (`CUE_TAIL`) but never after the next cue starts, and the last cue ends by the rendered video's length (`captions(edl, length)`; `main()` passes the ffprobe duration). Before, most cues ran 0.15 s into the next and the player drew both stacked; the 14 caption files were clamped the same way, a few numbers Whisper split ("1 ,800", "0 .5") were joined, and `site/src/components/video/captionFiles.test.ts` now checks every caption file for split numbers, overlapping or empty cues, and a last cue past its lesson's `durationSec` (`media/pipeline/tests/test_render_captions.py` tests the rule).<br>**Re-running it overwrites the hand-fixed captions and the poster;** restore the captions from git afterwards.<br>`--encoder h264_nvenc|libx264`; refuses to overwrite a finished video without `--force`. |
| `web720.py <id>` | Two-pass x264 1280x720, at most 1000 kbps video, sized to stay under 90 MiB, AAC 96k. Writes `deploy/web-videos/<id>-720p.mp4` and a copy in `site/media/videos/`. Pages publishes the 14 Pages lessons' copies from `deploy/web-videos`; a new lesson's copy goes to the media host instead (7.5). |
| `check_answers.py` | SymPy checks: `--problems <file>` (every committed practice problem, from `npx tsx scripts/export-problems.ts`), `--analysis` (the worked examples in `media/analysis`), `--job <answers.json>` (a dashboard job's board examples). Exit 0 pass, 1 a check failed, 2 bad input, 3 crash. |
| `autocut.py <clip_id> --id <media-id>` | A first-draft EDL with a reason for every decision: trims dead air at the ends, plays silences of 3 s or more at 2x (board writing is never dropped), drops an earlier take when 12+ words are spoken again within 90 s. It keeps both takes, for review, when there is a silence of 3 s or more (by `silence.json`) between the earlier take's words or in the pause before the later take: that could be board writing, and the drop would cut it out whole. |
| `make_lesson.py --job <job.json>` | Writes `site/src/content/mcv4u/lessons/generated/<slug>.ts` and `index.ts` from an approved dashboard job (video on the media host, poster and captions on Pages). Refuses a hand-built lesson's id or slug. |
| `retime.py --old <live.vtt> --new <new.vtt> --moments <moments.json> --out <retime.json>` | For a replacement video: aligns the current and the new captions word by word (stdlib `difflib`, `[bracketed]` text dropped) and proposes a new time, with high, low or no confidence, for every moment the site points at (chapter starts, callouts, notes examples, Rewatch links). The worker uploads the result as `retime.json` for the admin's review. |
| `make_video_override.py --job <job.json> --edl <edl.json> [--poster <jpg>] [--captions <vtt>]` | For an approved replacement: writes `site/src/content/mcv4u/lessons/video-overrides/<slug>.ts` (the new video, its chapters and callouts, and the base-to-new times) and that folder's `index.ts`, plus the poster, captions, EDL and render map under the media id `<slug>-<first 8 of the job id>`. Never rewrites a lesson or skills file. `--check` only lists problems; `--reindex` only rewrites the index. |
| `worker.py [--once \| --check]` | The laptop worker for the dashboard (stdlib only). Settings are Windows user variables: `TANGENT_WORKER_TOKEN`, `TANGENT_API`, `WORKER_PUBLISH` (dry-run by default, or live), `WORKER_ENCODER` (`h264_nvenc` or `libx264` for render.py), `WORKER_POLL_SECONDS` (idle polling, default 15) and `TANGENT_BASH` (the Git Bash to run `publish-committed.sh` with, when it isn't found next to git). Its docstring lists every step; the admin side is in `docs/LESSON_BUILD.md` section 7, and replacing a live lesson's video in `docs/REUPLOAD.md`. |
| `run_all.sh` | Legacy (first batch only). |

**Toolchain**
- **Python:** `python` is Microsoft Store Python 3.11.9. faster-whisper 1.2.1, sympy 1.14.0 and pillow 12.1.1 live in its **user** site-packages, so **don't run pipeline or SymPy scripts with `python -I`**: isolated mode hides them (ModuleNotFoundError). Run them with plain `python` from a clean working directory. CUDA DLLs come from the nvidia-cublas, cudnn and nvrtc wheels. `py` is 3.13 without these packages.
- **ffmpeg** 8.1.1 (gyan.dev build, with nvenc and libx264).
- **GPU:** RTX 4060 Laptop (8 GB). Transcribing is fast: about 9 s for 4 minutes of audio.

### 6.2 Building a new lesson end to end

Follow **`docs/LESSON_BUILD.md`** exactly:
1. **Ingest** the clips: add them to the manifest and run ingest.py. Afterwards, compare `unzip -l` of each new zip with the manifest, so no video is skipped silently.
2. **Analyse:** write `media/analysis/<clip>.json`, shaped like `IMG_7685_369MB.json`. The board is the authority, not Whisper. Check every answer with SymPy.
3. **Edit and render:** write the EDL `media/edl/<id>.json`, shaped like `quotient-rule.json`. Then run, in order:
   - `verify_cuts.py`;
   - `render.py --preview`;
   - `render.py`;
   - `verify_cuts.py --rendered`;
   - `web720.py <id>`;
   - before publishing (main session): copy the 720p to the media host (`docs/LESSON_BUILD.md` section 2, step 6).
4. **Fix the captions:** bracket every editorial change, and leave the teacher's name out (owner, Nov 28). Keep every cue ending by the next one's start, and join any number Whisper split ("1 ,800"); `captionFiles.test.ts` checks both.
5. **Write the lesson** in `site/src/content/mcv4u/lessons/<slug>.ts`, copying `quotient-rule.ts` except its video addresses: a new lesson's `src` and `srcSd` are its media-host address (7.5).
   - Chapters and callouts use **final-video seconds**, mapped through `render.json`.
   - notesDoc is built only from the video. Tips not in the video are labelled "From us (not in the video)".
   - The lesson summary and the unit summary describe what the video actually teaches.
6. **Write the skills** in `skills/<slug>.ts` plus a `.test.ts`.
   - Worksheet-style, the video's method, rejecting copies, with misconceptions, `t` links, category, marks, and SymPy meta.
   - Register them in `skills/index.ts` and replace the `soon(...)` entry in `course.ts`, editing only those lines.
7. **Check:** `measure-assessments` (about 20 min of practice), then regenerate the assessment facts (`npx tsx scripts/assessment-facts.ts`, 5.3) and commit the file with the lesson, `tsc -b`, `oxlint`, and the contract test plus `src/content`, then the full suite in the background.
8. **Main session only:** commit, then publish (2.5 #1).

### 6.3 Footage inventory

Raw footage lives in `C:\Users\neele\Downloads\HighschoolVids\highschool calc videos\` (gitignored, about 13 GB). Everything is iPhone 16, 1920x1080, 30 fps.

**Same-named files are not always one recording, so check each one's content:**
- **Parts of one take:** IMG_7673, IMG_7681.
- **Alternative takes:** IMG_7686 (two takes of the chain-rule intro).
- **Trims of one long recording that span two lessons:** IMG_7725 (the ln rule and examples, then the aˣ greeting after the board was cleaned).

| Clip id | Length | Recorded | Used in |
|---|---|---|---|
| IMG_7670_19MB | 11 s | Nov 3 | First Principles greeting |
| IMG_7673_1_761MB | 403 s | Nov 3 | First Principles formula and Example 1 |
| IMG_7673_1018MB | 539 s | Nov 3 | First Principles Example 2 and recap |
| IMG_7674_243MB | 130 s | Nov 3 | Power Rule intro (take 12 of 12) |
| IMG_7676_439MB | 234 s | Nov 3 | Power Rule Examples 1-2 |
| IMG_7681_277MB | 147 s | Nov 3 | Power Rule Example 3 |
| IMG_7681_1_646MB | 343 s | Nov 3 | Power Rule Examples 4-5 |
| IMG_7684_20MB | 12 s | Nov 3 | Greeting for both Product Rule (3.30-6.81) and Quotient Rule |
| IMG_7685_369MB | 196 s | Nov 3 | Quotient Rule example |
| IMG_7686_1_48MB | 27 s | Nov 3 | Chain Rule intro |
| **IMG_7686_39MB** | 23 s | Nov 3 | **Unused** (the weaker of two chain-intro takes) |
| unit-1-update/newbatch1_976MB | 517 s | Nov 3 | Chain Rule Examples 1-2 |
| unit-1-update/newbatch4_151MB | 82 s | Nov 3 | Chain Rule Example 3 |
| unit-1-update/newbatch3_274MB | 146 s | Nov 4 | Product Rule Example 1 |
| unit-1-update/newbatch2_495MB | 263 s | Nov 4 | Product Rule Example 2 |
| unit-2/IMG_7708_12MB, IMG_7708_358MB, IMG_7709_508MB | 7 s, 190 s, 270 s | Nov 4 | Higher-Order Derivatives |
| unit-2/IMG_7710_16MB, IMG_7713_1159MB | 10 s, 614 s | Nov 4 | Related Rates: Balloon |
| unit-2/IMG_7716_1431MB | 757 s | Nov 4 | Related Rates: Two Cars |
| unit-2/IMG_7721_826MB, 107MB, 8MB, 234MB, 153MB (in that order) | 437, 58, 4, 126, 81 s | Nov 5 | Related Rates: Conical Tank |
| unit-2/IMG_7722_15MB, IMG_7723_209MB, IMG_7723_734MB | 8, 112, 388 s | Nov 5 | Implicit Differentiation |
| unit-3/IMG_7725_15MB | 9 s | Nov 5 14:31 | aˣ greeting (board "Derivatives of exponential functions") |
| unit-3/IMG_7726_230MB, IMG_7726_323MB | 123, 172 s | Nov 5 | aˣ lesson (the plug for his "e explanation video" is cut) |
| unit-3/IMG_7727_15MB, IMG_7727_762MB | 8, 404 s | Nov 5 | logₐ x lesson |
| unit-3/IMG_7724_15MB, IMG_7724_289MB, IMG_7724_464MB | 9, 153, 246 s | Nov 5 | The Number e (ingested Nov 15) |
| unit-3/IMG_7725_14MB, IMG_7725_221MB, IMG_7725_443MB | 9, 118, 235 s | Nov 5 | The Natural Logarithm (the first two ingested Nov 15) |

**Footage dropped inside used clips:**
- Power Rule intro takes 1-11;
- newbatch1's second opener take and two "what is the chain rule" video plugs;
- newbatch4 take 1;
- the abandoned Example 3 start at the end of IMG_7676;
- the end of IMG_7681_277MB.

`media/analysis/*.json` exists for all 40 ingested clips, and there is one EDL per built lesson. Every clip on Drive so far is filed; only IMG_7686_39MB is unused.

### 6.4 IMG_7724 is NOT missing (verified Nov 14; resolved Nov 15)

**Resolved Nov 15:** the 5 clips are in the manifest (`8ecb336`), ingested, and edited into The Number e and The Natural Logarithm (`70298c8`). `unzip -l` of all 10 Drive zips matches the manifest, and `ingest.py` now prints `NOT IN MANIFEST` for any unlisted video in a footage zip. The rest of this section is the history.

**What went wrong (all times Nov 6 UTC):**

| When (UTC) | What happened |
|---|---|
| 00:18-00:54 | The teacher uploads the first 6 Unit 3 clips. |
| 01:28 (Nov 5 20:28 EST) | The owner posts the Unit 3 folder link with "UPDATE ALL THE VIDEOS ...". |
| 01:32 | The folder is listed: 6 clips. |
| 01:37 | `expected_clips.json` is written from that listing. |
| about 01:42 | The owner is told "Download all (6 clips, 1.8 GB)". |
| 02:20-02:36 | **The teacher uploads 5 more clips,** 48-64 minutes after the listing. |
| 03:30 | The owner exports the zips, so they include the 5. |

- Ingest then reported "FOUND highschool unit 3-20261106T033059Z-1-002.zip: 3 new clip(s)" for a zip that holds 5 videos, and the owner was told "3 of the 6 Unit 3 clips are now filed" without anyone noticing.
- From Nov 5 23:17 EST onward, the owner was told the e and ln explanation "isn't in the Drive".
- On Nov 6 02:08 EST he was asked to "Ask [the teacher] whether IMG_7724 is still on his phone". He may have done so.

**The 5 clips** (the Drive title of every one is lowercase `IMG_7724.mov` or `IMG_7725.mov`):

| Name inside the zip | Zip | Bytes | Drive id | Drive created (UTC) | Length | Content (from frames and a scratch Whisper pass) | Clip id after ingest |
|---|---|---|---|---|---|---|---|
| `IMG_7724(1).mov` | `...-1-002.zip` | 15,348,585 | `1BdWfly8_DL3Tft1GAi1ASFcBV6vcMNQJ` | 02:24:32 | 8.6 s | Greeting, "taking derivatives with the number e". Board: "Derivative with the number 'e'". | `IMG_7724_15MB` |
| `IMG_7724(2).mov` | `...-1-001.zip` | 289,010,804 | `1z3anN9tNNI6rRt5ZyLSSKw4xTRiftWeo` | 02:31:12 | 153 s | **Rule:** "As we all know ... the derivative is itself" (no derivation), and "almost every time you'll use the chain rule", shown in Leibniz notation.<br>**Ex1** e^(8x) gives 8e^(8x).<br>**Ex2** e^(x²) gives 2xe^(x²), but he **says** "2x e to the 2x" (about 1:51).<br>**Ex3** e^(3x²+7x) gives e^(3x²+7x)(6x+7).<br>**Board slips:** Ex2 and Ex3 Leibniz lines start "y =" with no prime, and Ex3's final line has no brackets ("= e^(3x²+7x) · 6x+7"). Both need correction callouts, like the chain rule's bracket fix. | `IMG_7724_289MB` |
| `IMG_7724.mov` | `...-1-002.zip` | 464,482,637 | `1mxmdsWwPQ1wqkkJdn9r8qH7j2yYL-gwU` | 02:36:25 | 246 s | **Ex4** x²e^(−x) by the product rule gives xe^(−x)(2 − x); slips "minus, sorry" and "factor out 2x ... oops, scratch that". An "erase this step ... pause or rewind" aside.<br>**Ex5** y = xe^(2x), y″ = 4e^(2x)(1 + x); he calls the product rule the "power rule" twice.<br>The sign-off is cut off. | `IMG_7724_464MB` |
| `IMG_7725(2).mov` | `...-1-001.zip` | 14,764,601 | `1P0v4I9gEelIzhpYGVVA0iscKW735LBaU` | 02:21:49 | 8.7 s | ln greeting. Board: "Derivatives Using 'ln'". Whisper hears "the one function". | `IMG_7725_14MB` |
| `IMG_7725(1).mov` | `...-1-001.zip` | 221,804,728 | `163sigKhpkCNRBbHYvc5u6reDBM5mUB6J` | 02:20:05 | 118 s | **Rule:** (ln x)′ = 1/x, stated not proved, and chain rule in Leibniz notation.<br>**Cut:** a plug for his explanation video at about 11.6-18.6 s.<br>**Ex1** ln 8x gives 1/x.<br>**Ex2** ln(5x³+3x+1) gives (15x²+3)/(5x³+3x+1).<br>Whisper invents a "Thank you." after the end. | `IMG_7725_221MB` |

- **Where they are:** both zips are named `highschool unit 3-20261106T033059Z-...` and sat in `C:\Users\neele\Downloads`. They were still there on Nov 14 and are gone by Dec 1, after every clip was ingested (15.3). The 5 clips total about 1.0 GB.
- **The zips may be deleted.** On Nov 5 the owner was told he could delete the zips himself "once I confirm every clip is in", and that confirmation was never sent. **Ask him to keep the two Unit 3 zips.** If they are gone, he must download just these 5 files again from the Unit 3 folder (ids above).
- **Scratch checks will vanish.** The frames and scratch Whisper transcripts used for the table above are only in the handoff session's scratchpad (`…\ecf8e81d631b5282\a70d69d2-5ffd-459c-bc85-5121bb44313c\scratchpad\u3extra\` and `u3frames\`), which may be cleaned. Ingest writes the real transcripts; analysis files come after that.

**This completes both lessons:**
- **The Number e:** IMG_7724_15MB, then IMG_7724_289MB, then IMG_7724_464MB.
- **The Natural Logarithm:** IMG_7725_14MB, then IMG_7725_221MB, then the existing IMG_7725_443MB.

The e lesson comes first, because ln Example 4 uses e^(2x). That matches `course.ts` and the class order.

**To pick them up:**
1. Add 5 entries to `media/pipeline/expected_clips.json` under `"dir": "unit-3"`, with names `IMG_7724.mov` / `IMG_7725.mov`, the exact sizes and the Drive ids above.
2. Run `python media/pipeline/ingest.py` **without `--once`**, in the background.
3. **Don't delete the Unit 3 zips before this.** Check free disk space first.

**When building and publishing:**
- **Rewrite three summaries in `course.ts` from the video:**
  - the Unit 3 summary (line 87, currently about aˣ and logₐ x only);
  - `the-number-e` (line 89, "See why eˣ is its own derivative ...": he doesn't show why);
  - `natural-logarithm` (line 90, "Define ln x as the inverse of eˣ ... log laws first": not what he teaches).
- **Extension badge:** decide whether ln keeps `extension: true` (11.1 #12).
- **Fix the "not on the site yet" notes lines** (4.1, Unit 3) and the EDL note marks.
- **Tell the owner** that aˣ and logₐ x become 3.3 and 3.4.
- **Update** `media/analysis/IMG_7725_443MB.json` and the memory notes (`docs/RESHOOT_LIST.md` §1 was corrected on Nov 14).
- **Publish only after the test-length decision** (11.1 #1).

### 6.5 What the teacher still needs to record

The source is `docs/RESHOOT_LIST.md` (its IMG_7724 line was corrected on Nov 14).

- **Must fix:** Product Rule Example 1, the expand-and-collect step (about 25 s). The correct answer is 15x⁴ + 6x² − 1.
- **Not recorded at all:**
  1. **Equations of Tangents.** Unlocks the 3 held-back f′(a) and tangent skills.
  2. Chain Rule Part II (Leibniz). The class says this layout is expected on tests.
  3. Velocity and Acceleration.
  4. Related Rates Part II (cylinders, prisms) and the Recap.
  5. Composite Functions; Chain Rule Part III (combining the rules).
  6. Differentiability; Limit Laws.
  7. Unit 3 Recap.
  8. Units 4, 5 and 5.5.
  9. Vectors.
- **Gaps between the class tests and his videos** (found in the Nov 4-5 course Drive digest; they explain why practice leaves these out):
  - a 5-mark **proof of the quotient rule** via the product rule;
  - **first principles on a rational function** like 1/(x − a), plus a domain item (his video does a polynomial and a square root);
  - the **ln proof by implicit differentiation** (the class notes say it "may be on the test"; he only states the rule);
  - tests want **positive exponents** and **tangent lines in Ax + By + C = 0**. His power-rule video calls negative exponents a full answer, so the lesson accepts both.
- **Optional:**
  - add-on videos from `RECORDING_PLAN.md` (V02, V06, V09, V11, V20, V31);
  - the per-lesson verbal-slip fixes in RESHOOT_LIST §2.
- **Filming tips:** write bigger, step aside after each line, hold 1-2 s at the start and end, one example per video, don't mention videos that aren't on the site, read final answers aloud.
- **Hosting:** new videos go to the media host, so the Pages size limit no longer blocks Units 4 and later (7.5).

---

## 7. Deployment

### 7.1 Where it lives

- **Hosting:** GitHub Pages, repo `neelesh-7/neelesh-7.github.io`, branch `main`, legacy build from `/`, custom 404 on.
- **Domain and certificate:** custom domain `stayonthetangent.ca`, HTTPS enforced. The certificate covers the apex and www, expires 2027-02-03, and renews automatically.
- **Last build:** Pages `2a7ac4d` from `ddd525e` (Dec 1); a later deploy is recorded in section 0. Since Nov 28 the repo's history starts at one fresh commit, `0185c12`, with each deploy since on top of it (7.5); the deploy commits listed in 15.1 are from before.
- **DNS:** at Cloudflare, **DNS only (grey cloud) so GitHub can issue the certificate.**
  - 4 A records on `@`: 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153.
  - 4 AAAA records on `@`: 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153, 2606:50c0:8003::153.
  - CNAME `www` → `neelesh-7.github.io`.
- **Redirects:** `www`, `http://` and `https://neelesh-7.github.io/` all 301 to `https://stayonthetangent.ca/`.
- **Every page of the app answers 200** (Dec 2026): a direct load or a refresh of `/units`, a unit, a lesson, its practice, a test, `/progress` and every other route gets the app with HTTP 200, so the browser logs no 404. Pages has no rewrite for a single-page app, so `deploy-pages.mjs` writes `index.html` again at each page's address (7.2). Any other path still gets `404.html` (a copy of `index.html`, where the app shows "page not found") with HTTP 404. The site stays out of search either way (the noindex tag and `robots.txt`, 11.1 #2).
- **Media:** videos stream with Range requests (206). Posters and captions return 200.

### 7.2 What `site/scripts/deploy-pages.mjs` does

1. Runs `npx tsc -b`, then `vite build` with `VITE_STATIC_SITE=1` into `deploy/build`.
2. Empties `deploy/site` except its `.git`, then copies the build in.
3. Copies **only the 720p files that committed lesson files reference** from `deploy/web-videos/` (it greps `srcSd: '/media/videos/...'`), and fails if one is missing. Also copies posters and captions, skipping demo files.
   - **A replaced video is skipped:** when a file in `lessons/video-overrides/` replaces a lesson's video (its `replacesSrcSd` header line), that lesson's old 720p file is left out, and the Staged line ends with "skipped N replaced video(s)". The file stays in `deploy/web-videos/` for a rollback (`docs/REUPLOAD.md`).
4. Writes:
   - `.nojekyll`;
   - `CNAME` = `stayonthetangent.ca` on every deploy (override with `PAGES_DOMAIN`; empty turns it off);
   - the noindex meta tag into `index.html` (it stops if `index.html` has no `<head>`, or a relative `src` or `href` (not starting with `/`, `http`, `data:` or `#`), which would break in a page's folder);
   - `404.html` as a copy of `index.html`, for any path that is not a page;
   - `robots.txt` with `Disallow: /`;
   - **a copy of `index.html` at every page of the app** (`site/scripts/pages-site.ts`): `<path>.html` and `<path>/index.html` for each route in `src/App.tsx`, its `:courseSlug`, `:unitSlug` and `:lessonSlug` filled in from the content registry's published lessons (so a new lesson gets its pages on the next deploy), plus old addresses a redirect route still catches (`/challenge/<course>`). How Pages finds them was checked on Dec 4 2026 (the notes are in `pages-site.ts`): `/units` is served from `units.html` and `/units/` from `units/index.html`, both with 200 and no redirect, whatever the query. A route with a parameter `pages-site.ts` doesn't know stops the deploy, and so does a page file that would overwrite a file already in the site. The Staged line counts the app pages.
5. Refuses any file over 95 MiB (GitHub's hard limit is 100 MiB). Sizes in the log are given in bytes, MB (1,000,000 bytes) and MiB (1,048,576), the byte count first (`sizeText`; `worker.py` reads it from the Staged line).
6. With `--push`:
   - commits as the gh user's noreply address (only if something changed);
   - runs `git push -f https://github.com/neelesh-7/neelesh-7.github.io.git main`, using gh as the credential helper and `http.postBuffer=524288000`. The bigger buffer was added after a 700 MB push failed with HTTP 408.

### 7.3 The safe publish procedure

1. **Commit only finished files.** Agents or other work may have the tree half-edited.
2. **Run `bash site/scripts/publish-committed.sh` from the repo root** (`--dry-run` builds and stages only; `<commit>` publishes an older commit). It:
   1. creates a detached `git worktree` of the commit in a mktemp folder;
   2. makes **directory junctions** (`cmd //c mklink /J`) from the worktree's `site/node_modules` and `deploy/` to the main repo's;
   3. runs `node scripts/deploy-pages.mjs --push`;
   4. on exit, removes the junctions **first** with `cmd //c rmdir`, then runs `git worktree remove --force` and `git worktree prune`.

   **That order matters:** removing a worktree with junctions still inside can delete the real `node_modules` and `deploy` contents. Sanity check afterwards: `site/node_modules` should still have about 149 entries.
3. **Verify:**
   - `gh api repos/neelesh-7/neelesh-7.github.io/pages/builds/latest --jq '.status + " " + .commit[0:7]'` shows `built <sha>`;
   - the live `index.html` `assets/index-*.js` name matches `deploy/site/index.html`;
   - a video Range request returns 206;
   - the page shows no course codes or city names.
4. **Background:** these scripts replaced the old scratchpad `deploy-head.sh` and `check-head.sh`, which were lost when that scratchpad was cleaned. Both were tested on Nov 14. **Never publish with `cd site && node scripts/deploy-pages.mjs --push` directly** (the memory note still says to): that builds the working tree.

### 7.4 Size and limits

- **Published size (Pages `2a7ac4d`, Dec 1):** 941,429,366 bytes (897.8 MiB) in 258 files. The 14 videos account for 933,381,786 bytes, 28.5 to 92.5 MB each.
  - Largest: related-rates-cartesian 92.5 MB, related-rates-cones 92.4 MB, power-rule 91.4 MB, first-principles 91.4 MB.
- **GitHub Pages limits:**
  - **Site size:** a published site may be at most 1 GB, and the source repo should stay under 1 GB. `deploy-pages.mjs` refuses a site over 990,000,000 bytes, so about 48.6 MB is left: not enough for another 50-90 MB lesson video. That is why every new video goes to the media host (7.5).
  - **Bandwidth:** a soft limit of 100 GB per month. With 28-92 MB videos, that is roughly 1,000-2,000 full video views a month. This matters if search listing is turned on, and it is a second reason for 7.5.
- **History:** since Nov 28 the Pages repo on GitHub starts at one fresh commit (7.5) and is about 738 MiB (`size` 755,463 KB on Dec 1); it grows again with every changed video. The local `deploy/site/.git` is about 1.14 GiB, as it still holds the objects from before Nov 28.

### 7.5 Videos off GitHub Pages (decided Nov 16: the Oracle VM, not R2)

Every new lesson's video is served from the media host, `https://media.stayonthetangent.ca/videos/<id>-720p.mp4` (Caddy on the Oracle VM over `/var/lib/tangent/media/videos`, Range requests), whether it is made through the dashboard or built by hand:
- **Dashboard:** when a job is published live the server copies the approved 720p preview there as `<slug>-720p.mp4`; the worker needs no extra credentials. Rolling one back: `docs/LESSON_BUILD.md` section 7, "Rolling back a dashboard lesson".
- **By hand:** the 720p from `web720.py` is copied there before the lesson is published, and the lesson's `src` and `srcSd` are that address (`docs/LESSON_BUILD.md` section 2, step 6, and section 3).

Posters and captions stay on Pages. The 14 lessons already on Pages stay where they are; `deploy-pages.mjs` refuses a site over 990,000,000 bytes (7.4).

**The Pages repo's history was replaced on Nov 28 by one fresh commit** (`0185c12`, the tree of `fb74a94`, force-pushed; the owner's name-removal request). GitHub still serves the old commits by their ids, and they still hold what the Nov 28 change removed, until GitHub Support purges them; asking is the owner's call.

**Replaced videos (Nov 17, `docs/REUPLOAD.md`):** when an admin replaces the video of any live lesson, a Pages lesson included, the new video is served from the media host as `videos/<mediaId>-720p.mp4` (media id `<slug>-<first 8 of the job id>`, so nothing is overwritten), and the old 720p file is skipped from Pages (7.2). Its new poster and captions, when the job makes them, go to Pages under the media id. The old video still sits in the Pages repo's history.

### 7.6 The API and media host

- **Oracle Cloud Always Free VM** `tangent-api` (Toronto), 40.233.105.205, SSH `ssh -i ~/.ssh/tangent_oracle ubuntu@40.233.105.205`.
- **Cloudflare A records, DNS only:** `api` and `media` → 40.233.105.205. Caddy issues the certificates.
- **Deploy:** commit, then `bash site/ops/oracle-vm/deploy.sh` (or `<commit>` to roll back). It ships `git archive`, runs `npm ci` and `build:admin` on the VM, switches `/opt/tangent/current`, restarts and checks `/api/health`. It keeps 3 releases.
- **Order for a change that touches both:** back up (`sudo systemctl start tangent-backup`), deploy the API, check it, then publish the site with `publish-committed.sh`. The Nov 19 release (`b3b1401`) added a third step once: `deploy.sh --setup` after the site was published, which installed the unit with `ADMIN_SITE_URL` (the `/admin` redirect, now on). Later releases need `--setup` only when a unit file changes.
- **The dashboard lives on the site now:** use https://stayonthetangent.ca/admin. The API host still builds its own copy (`build:admin` in `deploy.sh`), served only where `ADMIN_SITE_URL` is empty (local dev); there it hides View site, since `/` on that host is the API's 404.
- **Secrets:** only `/etc/tangent/tangent.env` on the VM and the Windows user variable `TANGENT_WORKER_TOKEN`. `~/set-tangent-secrets.sh` (outside the repo) writes both.
- **Free-tier caveats:** Oracle may reclaim an Always Free VM that stays idle for 7 days (upgrading the account to Pay As You Go, still $0 within the free limits, is reported to stop that), and the public IP changes only if the instance is terminated (then update both A records). Pull the nightly backups to the laptop with `pull-backup.sh`.

---

## 8. Machine and tooling gotchas

**Shell and editing**
- **Platform:** Windows 11 Home. The Bash tool is Git Bash (`/c/Users/...` paths); PowerShell is also available. Use absolute paths, because the working directory resets between calls.
- **Heredocs:** heredocs containing apostrophes fail ("unexpected EOF while looking for matching `'`"). Write scripts to a file with the Write tool and run that file.
- **Python strings:** strings containing `C:\Users` raise a unicodeescape error; use forward slashes or raw strings.
- **Escapes that turn into characters (Dec 5):** a regex `\b` written through a Bash heredoc reached a test file as a backspace byte (0x08), so its checks could never fail; build backslashes with `chr(92)` in a script, or use the Edit tool, and scan for control characters afterwards. The other way round, an escape such as `\u2014` typed into the Edit tool can land as the character itself, an em dash in a student string: check the bytes after such an edit.
- **Junctions:** `cmd //c mklink /J <link> <target>` works only **without** embedded quotes (our paths have no spaces). Remove a junction with `cmd //c rmdir <link>`.
- **Line endings:** some files are CRLF (for example `skills/quotient-rule.test.ts` and the `.vtt` captions); `site/.gitattributes` governs the rest, and `core.autocrlf` is false.
  - Prefer the Edit tool.
  - Python edits must detect and keep the file's line ending (open with `newline=''`).
  - Git's "CRLF will be replaced" warning on `.vtt` files is harmless.
- **Workflow scripts:** a workflow script with CRLF line endings is rejected ("control characters"); strip the CRs.
- **Unicode output:** set `PYTHONIOENCODING=utf-8` when Python prints Unicode, and avoid `→` in console prints.
- **Missing tools:** no `bc` and no `strings` in Git Bash.
- **Path conversion:** MSYS converts arguments that start with `/` into Windows paths (for example in `curl -w`); set `MSYS_NO_PATHCONV=1` if that matters.
- **Python isolated mode:** don't run pipeline or SymPy scripts with `python -I` (6.1).

**Waiting and background jobs**
- **No foreground sleep.** `sleep` chained before commands is blocked. Use `run_in_background`, or Monitor with an until-loop. Monitor watchers expire after 30 min.
- **Stopping jobs:** TaskStop kills the bash process but not its child node or vitest. Find them with `Get-CimInstance Win32_Process` (filter on the command line) and `Stop-Process -Force`.
- **Machine load:** the laptop is heavily loaded by the owner's other work (qemu or Docker, his Formula project servers, other sessions, Chrome).
  - The full vitest suite takes 4-20 min. Run it in the background with `--testTimeout=180000 --hookTimeout=60000`.
  - **Not only timing tests time out.** On Nov 6, under load:
    - `server/app.test.ts` "allows 20 reports per IP per hour ..." and 3 `power-rule.test.ts` tests failed at default timeouts;
    - `skills.contract.test.ts` (219 s), `quotient-rule.test.ts` (232 s) and two `power-rule.test.ts` tests (208 s and 211 s) exceeded 120000.
    - All passed on a rerun.
  - **Rule:** rerun any timed-out or timing-sensitive file alone with `--testTimeout=180000` before calling it broken. The usual flakes are `src/engine/latex/perf.test.ts` "checks an answer in well under 5 ms" and `src/lib/search/search.test.ts` "stays fast and small".
  - Never weaken a correctness test.
- **Agent watchdog:** a subagent with no output for 600 s (10 min) is killed. Agents must run long jobs (full vitest, big SymPy sweeps, renders) in the background and keep foreground commands under about 4 min.

**Ports and browsers**
- **Ports:** the owner's preview uses 5173 (Vite) and 8787 (API) under the launch config `tangent`. Agents use other ports and kill their servers afterwards. `preview_stop` needs the serverId.
- **Local simulations (Dec 2026):** the Dec 5-6 simulations and browser checks drove headless Chrome (always with `--mute-audio`) against a local production stack: the real server (`server/index.ts --prod`) serving a build of the commit on 127.0.0.1:8899 with a throwaway database. The stack is not in the repo. Its script is `…/redesign/sim-1201/sim-server.mjs`: it serves `sim-1201/wt/site/dist`, a build (`npm run build`) in a git worktree of the commit at `sim-1201/wt` (`git worktree list` shows it), and keeps its database, uploads and test accounts in `sim-1201`. A local, uncommitted launch config entry `tangent-sim` in `launch.json` (node on that script, port 8899) started it; add it again when needed. Rewrite them if they are gone. Two traps:
  - An analytics simulation on that `--prod` server must send a user agent without "Headless": in production `STATS_ALLOW_BOTS` is ignored, and `POST /api/stats` answers 204 and counts nothing for a user agent that looks like a bot (`looksLikeBot` in `server/stats.ts`), as headless Chrome's own does. The page itself sends nothing under automation (`navigator.webdriver`) unless `tangent.stats.debug` is `1` in its localStorage.
  - A check script run from Git Bash needs `MSYS_NO_PATHCONV=1` (Path conversion, above), or an argument such as `/course/calculus-and-vectors/...` reaches it rewritten as a Windows path.
- **Built-in browser pane:**
  - It is not signed into Google, and never sign in for the owner.
  - It is often hidden: screenshots come back blank or time out, and `javascript_tool` times out at 45 s. Prefer `read_page`, DOM checks and short scripts.
  - Hidden, its viewport is 0x0 and pages stall: set a size with `resize_window` (e.g. 1024x768, or 320 wide for phones) and take a screenshot to make the page render. Screenshots then lag about one step behind, so trust DOM measurements (`scrollWidth`, `getBoundingClientRect`) over pixels, and never `await` a timer in `javascript_tool`.
  - The local cross-origin rig used for the Nov 19 dashboard check: a static build (`VITE_STATIC_SITE=1`, `VITE_API_ORIGIN=http://localhost:8795`) served by `vite preview` on 5190, and the API on 8795 with a scratch `DB_PATH`, `CORS_ORIGINS=http://localhost:5190` and `ADMIN_SITE_URL=http://localhost:5190/admin`. Sign up the test admin before listing it in `ADMIN_USERNAMES`; a test upload's chunk 0 needs `ftyp` at bytes 4-8.
  - Leftover test progress in its localStorage can look like the owner's mistakes, so clear `tangent.progress.v1` after testing on the live site.
  - **Rig scripts (Nov 25; kept in that session's scratchpad, not in the repo; rewrite them if they are gone):**
    - `xo-newenv.mjs` writes a fresh `xo-env.json` and prints only its key names.
    - `xo-pw.mjs` (port 5199) hands the test passwords to the page on request, so they never appear in a log. The API host's CSP blocks it on `localhost:8795/admin/`; sign in on the 5190 build instead, since localhost cookies are shared across ports.
    - `xo-seed.mjs signup|students|jobs|reject <jobId>`, `xo-stats.mjs` (anonymous counts as from 14 browsers). Reach metrics such as `video.reach` must send every decile up to the furthest, as real browsers do, or the finish rates come out wrong.
    - `xo-retime.mjs` plays the worker: report.json and, for a replacement job, retime.json from its own moments, then ready for review.
    - `xo-static.mjs` (Nov 26, port 5191) serves the same build like Pages does, with `/media/*` from `site/media`. `vite preview` proxies `/media` to the API port, so without the API the captions answer 502 and a lesson's Transcript tab disappears.
    - Slow uploads with an XHR wrapper in the page (8 s per chunk PUT). A wrapper that delays `send` makes an aborted request go out late, and those 415s come from the wrapper, not the app.
  - **The hidden pane runs no frames:** `requestAnimationFrame`, timers, smooth scrolling and ResizeObserver stall until a screenshot is taken. Use the batch tool's `wait`, never await timers in `javascript_tool`. Navigating to the same path with a new hash does not reload the page, so call `location.reload()` after a rebuild. The opposite trap: `navigate` to another path is a full page load, which resets in-tab state (the upload session, for one). To test state that must survive moving around the site, move with `history.pushState` plus a `popstate` event and set a `window` marker to prove there was no reload.
  - **Ending a test session mid-use:** `fetch('http://localhost:8795/api/auth/logout', {method: 'POST', credentials: 'include', ...})` from the page ends the session on the server only; the next admin poll (10 s on Jobs) gets 401 and shows the session-ended prompt.
- **Chrome extension:**
  - It drops often; check `list_connected_browsers`, and ask the owner to reconnect (the extension's side panel, same account) if it's missing.
  - On the Cloudflare dashboard, screenshots can time out; wait a few seconds and re-check.
  - The longer IPv6 value shifts the form when adding AAAA records, so zoom in and verify the proxy toggle before saving.

**Drive, disk and the pipeline**
- **Google Drive connector:** metadata and small files only (10 MB download cap), and no video transcripts. The teacher's files are not link-shared, so the owner downloads zips in his own browser ("Download all", then "Download anyway" on the virus-scan warning).
- **Drive searches:**
  - Compare **createdTime**, not modifiedTime. In Unit 1, newbatch1-4 were created up to 18:53:14Z but modified up to 18:57:41Z, and a `modifiedTime >` query on Nov 14 even returned files outside the range.
  - List the whole folder and compare.
  - The owner's own backup copy of the project in My Drive (`HighschoolVids`, id `1jmWqzidQEGOyy3ID0rT3Uvg6itqt6xX6`) duplicates the clips. Filter by the video folders' owner or by the folder ids.
- **The teacher keeps adding files after sharing a folder.** Re-list the folder right before the owner downloads, and compare `unzip -l` with the manifest after each download.
- **Disk:** C: is the only drive, 99% full, with 19 GB free of 929 GB on Nov 14, and it keeps falling while the owner works. Re-check before ingesting or rendering. A 1080p render is 100-500 MB; extracting the 5 clips needs about 1 GB.
- **Whisper mishearings:** the board decides. Watch for:
  - the teacher's name (leave it out of the captions);
  - "Calculi students" and "Calculate students";
  - "log" for ln; "one function" for ln function;
  - "code" for cone;
  - "liveness" for Leibniz;
  - "power roll";
  - "2 of h" for "2 over h";
  - "excellent negative" for "x to the negative";
  - invented "Thank you" over silence.

**Repo and harness**
- **Branch name:** the harness may say the main branch is `main`. Locally the source repo's branch is `master`, and it tracks GitHub's `main` (push with `git push origin master:main`; a plain `git push` errors because the names differ). The Pages repo uses `main`.
- **Warnings:** Node's DEP0190 warning about `shell:true` from `deploy-pages.mjs` is harmless.

---

## 9. How the work was done

- **Parallel subagents by lesson or work package.** Each got a self-contained brief:
  - read `docs/LESSON_BUILD.md` first;
  - own a disjoint set of files;
  - edit shared files (`course.ts`, `skills/index.ts`, `lessons/notesDoc.test.ts`, the search and nextStep tests) only on their own lines, with the Edit tool;
  - no npm installs and no git state changes;
  - use their own ports, and run long jobs in the background;
  - report back: lengths, chapters, callouts, skills mapped to worksheet types, practice minutes, blueprints, held-back types, reshoot notes, files changed, and test results.
- **Agents never commit, push or deploy.** The main session reviews the diff, runs `check-committed.sh` on the commit, commits and publishes.
- **Staging only one batch from shared files.** When several agents touch the same shared files, the main session builds each file from HEAD plus only that batch's lines (asserting unique matches). It then stages it with `git hash-object -w --no-filters <file>` and `git update-index --cacheinfo 100644,<sha>,<path>`. The working tree keeps everyone else's edits. In single-threaded work, a plain `git add <paths>` is fine.
- **Publish in batches,** each from a commit.
- **Verification:**
  - Every answer is SymPy-checked; sweeps of 4,000-11,000 problems per batch found 0 mismatches.
  - Renders are re-transcribed to check the joins.
  - Live pages are checked at 375 px and 320 px.
  - A regex check on live pages confirms no course codes or cities appear.
- **Commits:**
  - Run `git -c user.name="Tangent" commit` (email: see section 1).
  - The subject is plain English, ending "(owner request)" when he asked (his rule; section 1, Git identity row).
- **Workflows used** (`…\C--Users-neele-Downloads-HighschoolVids\a70d69d2-5ffd-459c-bc85-5121bb44313c\subagents\workflows\`):
  - wf_7f07920e: platform build;
  - wf_400f8bb5: first video edit;
  - wf_833f1371: content v2;
  - wf_8e86496d: reference-site exploration;
  - wf_a39e8bed: course Drive digest;
  - wf_a8f40bb4: parity v3;
  - wf_648e1aab: first run of this handoff (stopped), then a restart.

  The full transcript of the old session is `…\C--Users-neele-Downloads-HighschoolVids\a70d69d2-5ffd-459c-bc85-5121bb44313c.jsonl`.
- **Talking to the owner:**
  - Short, plain messages. Say what changed and where it is live, and ask one or two questions at most.
  - He often asks "how long is it gonna take?", so give concrete time estimates for long jobs.
  - Before long jobs, ask him to keep the laptop plugged in and awake.

---

## 10. Done (don't redo)

- 12 lessons built, verified and live; the Unit 1-3 tests and the exam are live.
- Worksheet-matched practice for the first three lessons (`f666c3b`); the later lessons were built worksheet-matched from the start.
- No cities or course codes, slug URLs, no em dashes, the new headline, the owner's Nov 6 page list, and the `/units` page.
- Custom domain, HTTPS, redirects, and a CNAME on every deploy.
- Contact email in the footer. The teacher's name was spelled right in the captions and the pipeline (since Nov 28 they don't name him at all).
- Related rates split into 3 lessons (the owner never objected).
- Safe publish and check scripts are in the repo (`cce586f`) and were tested on Nov 14.
- This handoff, rewritten memory notes and the corrected IMG_7724 line in `docs/RESHOOT_LIST.md` (Nov 14).

---

## 11. Open items

### 11.1 Decisions waiting on the owner

| # | Decision | Status / recommendation |
|---|---|---|
| 1 | **Test and exam lengths.** Under the coverage rule, with e and ln, every unit test is 45 min (target 30) and the exam 135 min (target 90). | **Settled Nov 15:** the owner said "Yes, publish" to keeping full coverage, so option (a) stands (`70298c8`: exam check 150 min, every unit test at most 60). e and ln went live that night. Raise it again when the exam nears 150 min. |
| 2 | **Search engine listing.** noindex and robots `Disallow` are still on. | Asked 3 times, no answer. If yes: remove both from `deploy-pages.mjs` (every page of the app already answers 200 there, 7.1). Mind the bandwidth limit (7.4). |
| 3 | **Video hosting before Unit 4.** | **Decided Nov 16:** the owner chose a free option, the Oracle VM (7.5, 7.6), not R2. Every new lesson, made through the dashboard or built by hand, puts its 720p video on `media.stayonthetangent.ca`; the 14 Pages lessons stay where they are. |
| 4 | **Source code backup.** Settled Nov 14: pushed to the GitHub repo `neelesh-7/Tangent` (`main`). It was public for under 10 minutes after the push; the owner then made it **private**. | Private had been recommended because the docs include paraphrased third-party class materials, and this file lists emails and account ids. Keep it private unless he says otherwise. |
| 5 | Units section on both the home page and `/units`: keep both, or only `/units`? | Asked Nov 6, no answer. Currently on both. |
| 6 | "Skills in this lesson" box (removed as a judgement call): bring it back? | Asked Nov 6, no answer. |
| 7 | The practice intro still has skill chips ("Tap a skill for 4 quick questions") linking `?skill=`. He asked to delete the "Practice a skill" sections, and that was applied to the unit page. | Low priority. Confirm whether he meant these too. |
| 8 | **Mastery challenges can raise a skill to Mastered.** This was decided on Nov 4 ("Tell me if you'd prefer either of those the other way"). He answered only the 3-hour exam point. PARITY_PLAN wrongly lists it as an owner decision. | Low priority. Current behaviour stands until he says otherwise. |
| 9 | The "review your mistakes" card under the lesson video stays (a judgement call; his list didn't mention it). | Low priority. Mentioned to him Nov 6, no reply. |
| 10 | Strand B on the Units overview read "Units 2–5.5", naming unpublished units. | **Done Nov 16** (owner: "fix these"): `strandUnits` in `courseHelpers.ts` names only published units, "Units 2 and 3" today, and updates itself. |
| 11 | Publish `docs/RESHOOT_LIST.md` as a shareable page for the teacher? | Offered 4 times (Nov 4 15:38, Nov 4 20:02, Nov 4 23:02, Nov 5 04:03 EST), never answered. |
| 12 | The Natural Logarithm: keep the Extension badge? | `course.ts` and COURSE_MAP mark it extension ("[EXT: ln derivative]"). Recommend keeping it; `70298c8` keeps it. He was told on Nov 15 that aˣ and logₐ x become 3.3 and 3.4. |
| 13 | **Cleanup** (C: had 54 GB free on Nov 15). | **The 10 Drive zips (15.13 GB) are no longer in Downloads** (gone by Dec 1; no session here removed them). Nothing is lost: every clip in them was ingested and matched to the manifest on Nov 15, and the raw footage is in `highschool calc videos/` (6.3).<br>**Safe to remove, still there:** `media/scratch` (537 MB), `media/previews` (465 MB), `deploy/.passlog` (172 MB), `deploy/build-check` (4 MB). Needs his OK; keep them until he answers.<br>**Keep:** `deploy/web-videos` (it feeds every publish), `site/media/videos` (1080p masters and the server build's src), `media/work` and the raw footage. |
| 14 | Minor parity decisions from Nov 5 (`docs/parity_v3_result.json`): weekly streak rule, whether 2 unit-test attempts is the right point to move on, calculator policy for Units 6-9. | Never asked. Low priority; current behaviour stands. |
| 15 | **A second high-school course (Phase E of the owner's Nov 16 CV brief).** Waits on a recording. | Build it when a recording for a second high-school course exists. Phase E's minimum is one recorded lesson with practice and the course's own exam spec. Per the brief: the second course with its own final exam, a course picker, the one-course shortcuts replaced (`DEFAULT_COURSE_SLUG`, `paths.course` going to `/units`), and `urlKeys.test.ts` covering the new course code (it already checks every course id in the registry). That makes his CV's plurals true ("different courses", "final exams"); for one course the rest of it already holds. Vectors is part of this course, so it doesn't count. The teacher was the only footage source, so ask the owner whether a recording is coming (11.3). |
| 16 | **A ceiling on failed sign-ins across usernames** (found by the Dec 6 rate-limit simulation). The sign-in limit is per username per IP, by design (`site/docs/ARCHITECTURE.md`), so one IP can try 10 passwords at every username every 10 minutes (password spraying); each try at a name with no account still costs one scrypt. | Not changed; low. Never asked. If he wants one: a second limiter keyed on the IP alone (for example 50 failures per 10 min) next to `loginFailures` in `server/auth.ts`. |

### 11.2 Engineering to-dos (no decision needed; tell the owner when done)

**Done Dec 5-6, not live until the next release** (the 60 problems the Dec 5 browser simulations confirmed, section 0; the fix workflow's areas, each fixed with tests that fail on the old code and then reviewed; details in sections 3, 4.1, 5 and 6.1):
- **Maths and checking:** a one-digit `\log` base as the box types it (`\log_54x`, the one high finding) and `x^22^{x}` (parser difference 7); the ln reread with its feedback note; the aˣ worked solutions ending in (k ln b)(bᵍ); the tangent part (b) in standard form; screen-only typing tips (`Problem.tip`, `ProblemPart.tip`); related-rates step 1 and Two Cars' a and b lines; the Unit 3 generators off the checker (`engine/sound.ts`); every sentence of every skill's text capitalised.
- **Practice:** the verdict kept in view after a Check and the sticky action row from 640 px; the bonus answer kept apart from the set (old sets read the new way; a redeemed one still counts in its kind's tally); an answered set finished on leaving; caret powers in Rewatch titles.
- **Showing maths:** inline maths tied to the punctuation after it (screen and notes), the right-edge fade on wide maths, the answer box's placeholder at the field's height, 44 px keycaps, spoken maths spacing.
- **Lesson and player:** the tab remembered per history entry; notes and chapter jumps that land; the heading reveal and list stagger set up after the first paint, and the player's frame measured by its ResizeObserver instead of during the commit (the Dec 6 traces of `6074cbe` still found the lesson laid out inside React's commit, by `useScrollRefresh`'s read of `document.fonts.ready`: the read is gone in the Dec 6 round below; since the second Dec 6 round the frame is CSS, so nothing is measured for it); captions only from the first play to the end card, one cue at a time, sized to fit a 288 px player; the 14 caption files and render.py's cue times; caret powers in chapter titles and goals.
- **Notes and print:** rule titles in sentence case; one "Example" label (screen readers too); page breaks from `printFit.ts`; the toolbar pinned only in large enough windows; one answer rule per worksheet; caret powers in print; the related-rates notes' "Find:" line.
- **Tests and exam:** results only after a reload of the test page; focus and scroll after Retake; the start screen's answer rule true for every question; "your class’s"; "Below Level 1" on the unit test start screen; Unit 1 and 2 summaries naming only published lessons; Up next no longer asking for 70% above 70%.
- **Site shell:** page loads that recover after the connection comes back, one guarded reload after a deploy, the "This page couldn’t load." screen, the "Loading Tangent…" line, a full-height loading fallback, and old id links moved to slug addresses on every page that takes one.
- **Speed:** the precomputed assessment facts (5.6), so the home page, unit page, lessons and header plan no test while they render.
- **Progress and accounts:** one "to fix" count on My progress with "To fix" tags, a named mistake from any part in a row's headline, hidden h2s and real `aria-controls` targets, choice answers typeset in the mistakes log, practice time with the bonus question; sign-out and reset that upload first and ask when they can't; the 200-character password limit on the client; form errors keeping focus; sync uploading the settled copy; the account chip's name.
- **Admin and server:** "1 chunk" and other counts of one; the Jobs table cells on the title's baseline; the reason a locked job's examples can't change (cancelled, rejected or rolled back); the server's 4xx codes, `jsonBody`, and `site/server/README.md`'s missing routes and real video hosting.

**Done Dec 6, after the browser checks of `6074cbe`, committed as `1aa0fe1`, not live until the next release** (browser-checked on a build of `1aa0fe1` on Dec 6: every check of its list, in "For the release of these rounds" below, passed but for what the next round fixes (the log key's check ran at 390 px with touch emulation, not on a real phone); the browser checks of `6074cbe` found 30 problems, all low or medium; the job-review simulation 4 job-page wording problems; the rate-limit simulation 5: two high (wrong sign-ins and sign-ups sent at the same time passed their limits), two low and one only a docs gap. Twelve areas fixed them, each with tests, an adversarial reviewer and a repair round for what the review found; details in sections 3, 4.1, 5, 6.1 and 8):
- **Accounts** (`pages/AccountPage.tsx`, `components/progress/ConfirmDialog.tsx`, `lib/progress/accountErrors.ts`, `components/feedback/ReportButton.tsx`): after a sign-up, sign-in or sign-out, focus lands on the new view's title (a swapped-in title no longer reveals, since a heading hidden by the reveal ignored `focus()`); the reset dialog keeps focus on "Resetting…" (`aria-disabled`, presses ignored while busy); the connection message and the Report dialog's student text use curly apostrophes, its offline line word for word the account one. Tests: `accountTitleFocus.test.ts` (the cause, `PageHeader`'s gating and `AccountPage`'s wiring, read from the source: nothing runs the real swap), `resetFlow.test.ts`, `accountErrors.test.ts`, `reportText.test.ts`.
- **Admin** (`src/admin/JobsList.tsx`, `jobs.ts`, `JobUploadPanel.tsx`, `analytics/LessonDetail.tsx`, `analytics/LessonsTab.tsx`): the Jobs list or table chosen by the panel's width (a container query at 40rem, the table's own width), so a 768 px tablet beside the open sidebar gets the list; an older job's date and time each on one line (`relativeTimePieces`), so table rows keep their height; the Replacement tag on the title's baseline; mistake labels drawn with KaTeX, with the label in words for screen readers (`MistakeLabel`, also the "Show as table" row header; the tooltip was the words too until the next round made it plain text with readable maths); an upload with every chunk on the server says only the server's final check is left. Tests: `JobsList.test.ts`, `helpers.test.ts`, `jobText.test.ts`, `analytics/tabsText.test.ts`.
- **Job pages, from the job-review simulation** (`src/admin/jobStatusText.ts`, new; `JobDetail.tsx`, `AnswersForm.tsx`, `RetimePanel.tsx`, `report.ts`): an approved job reads "Approved. Waiting for the worker to pick it up and publish it." until a worker claims it; a rejected, cancelled, failed or expired job promises no preview, captions, autocut report, SymPy results or proposals and says why (`missingWhy`: "before the worker got that far" for a job the worker never processed, `job.result` null, even after 30 days; the 30-day deletion only for a processed job); the preview's caption follows the status; the no-speech warning (Pipeline, below); a replacement's re-timing panel with no "two players", "Use preview time" or new-video play buttons before there is a preview, "N rows to set once the new video arrives." while it waits, "Not set" rows on a waiting or locked job, the count in rows ("N rows need you."), "Matched N% of the old video's words.", the warning tone kept on an editable job's "No proposals" notice, and the heading "Examples in the notes and Rewatch links" (`docs/REUPLOAD.md` step 4, `docs/LESSON_BUILD.md` section 7). Tests: `jobStatusText.test.ts`, `replace.test.ts`.
- **Pipeline** (`media/pipeline/verify_cuts.py`, `worker.py`): `verify_cuts.py --rendered` transcribes the render with `transcribe.py`'s voice filter (VAD), so a tone or music is no longer heard as words; an edit with no words is not compared (`ratio` null, `noSpeech` true, `words` 0); the worker's log line says so instead of formatting a null ratio (a TypeError); the job page says "No speech found in the recording: check that it has sound, and watch the whole preview before approving." (`renderWarning` in `src/admin/report.ts`, also for older reports with `autocut.words` 0). Tests: `tests/test_render_verify.py` (the VAD call and its settings equal to `transcribe.py`'s; Whisper not called with no speech), `tests/test_worker.py` (a no-speech run ends ready for review), `jobStatusText.test.ts`.
- **Server limits, from the rate-limit simulation** (`site/server/auth.ts`; `src/lib/progress/sync.ts`, `accountErrors.ts`): a wrong sign-in was counted only after the scrypt check, so wrong sign-ins sent at the same time all got a password check (20 at once passed the 10-try limit); each try is now counted before the password work, and a right password under the limit still signs in and clears the count. Sign-ups sent at the same time could pass the per-IP and overall hourly limits the same way; each is now counted once its name is free, before the hash. The sign-in and sign-up 429s carry `Retry-After` (`tooMany`). A sign-up refused by the hourly limits says "Too many new accounts right now. Try again later." (`signup_rate_limited`), no longer "Wait a few minutes". The per-username key is by design (11.1 #16). Tests: `server/app.test.ts` (20 wrong sign-ins at once give 10 × 401 then 429, the right password refused after; parallel sign-ups stop at the per-IP limit; `Retry-After`), `server/auth.test.ts` (the overall ceiling against 20 IPs at once; exact `Retry-After` on a fixed clock), `sync.test.ts`. The API needs a deploy for these.
- **"On the site now"** (`src/lib/stats/runtime.ts`): every full page load counted as another tab; a tab now beats once in any 2 minutes, across reloads and full loads in it (the last beat handed to the next page through the tab's `sessionStorage`, `tangent.stats.beat`, never sent; `beatWhenDue`, also on Back to a page kept in memory). Nothing new is sent. Tests: `src/lib/stats/index.test.ts` ("on the site now": one beat per tab in any 2 minutes).
- **Opening a lesson** (`src/lib/motion/scroll.ts`): `useScrollRefresh` listens for the font set's `loadingdone` event instead of reading `document.fonts.ready`; once `ready` had resolved, that read made the browser lay out the whole lesson inside React's commit (116 to 319 ms in the Dec 6 traces at 1440 px). So opening a lesson should now force no layout inside React's commit, as the Dec 6 A/B (which deferred the read) showed. The traces of `1aa0fe1` confirmed it at 1440 px only (no Layout event with a JS stack under `commitHookEffectListMount` after a click on The Derivative from First Principles or The Power Rule from /units, or a direct load of first-principles, motion on and reduced); at 375 px Auto quality's read of `window.innerWidth` still laid the lesson out there (200 to 356 ms), fixed in the next round (`quality.ts`), whose 375 px trace is still to run. The lesson's own first layout (about 100 to 150 ms) then runs in the browser's frame before the first paint: it moves, it does not get shorter. Tests: `motion.test.ts` (`ready` never read; a refresh on each `loadingdone`; the listener removed).
- **Showing maths** (`src/components/math/math-text.css`, `renderInline.tsx`, `MathText.tsx`, `keyboard.ts`; `problem/AnswerInput.tsx`, `problem/format.ts`; `progress/MistakeCard.tsx`): a long tied formula wraps inside its tie after a top-level operator or relation such as + or = (the implicit differentiation worksheet's Q3 ran 15 px out of its column on a phone), its full stop still held, and a tie inside a one-line place stays on one line; answer box labels with spoken prefixes; spoken maths in the Mistakes log's headlines (`MathText`'s `spoken`); a log key with a base slot. Known limits in 5.6. Tests: `plainMath.test.ts` (the CSS rules read from disk, their order, the Review page's nowrap), `AnswerInput.test.ts`, `speech.test.ts`, `mistakesToFix.test.ts`, `mathInputSize.test.ts` (the log key matches MathLive's typed shortcut).
- **Notes and print** (`src/components/print/WorksheetSheet.tsx`, `pages/UnitPrintPage.tsx`, `print/NotesSheet.tsx`, `lesson/NotesDoc.tsx`, `content/mcv4u/lessons/related-rates-cartesian.ts`): on paper the footer closes the last question (a copy inside it; a unit workbook's footer right after it) and the working space always prints with the last part; the unit cover's contents table on page 1; 4 px print padding on the notes' text, checks and "Think about it"; both Two Cars rule boxes as one gathered display each; worked example names in their own case, untitled ones too. Checked Dec 6 in muted headless Chrome with the new structure injected into the `6074cbe` build: no page starts with a Video line or a footer in the Unit 1 to 3 workbook solutions or in any lesson's solutions (default seed and seeds 1 to 3), and a last part taller than a page still takes its last step over with the Video line and footer. Printed to PDF from a build of `1aa0fe1` on Dec 6; what those prints found is in the next round. Tests: `printSheets.test.ts`, `notesLabels.test.ts`, `related-rates-notesDoc.test.ts`.
- **Player** (`src/components/video/SeekBar.tsx`, `CalloutOverlay.tsx`, `captions.ts`, `Html5Player.tsx`): the seek preview's raised powers no longer clipped (`leading-5`); under 576 px the caption box hugs its balanced lines (`useCaptionHugsLines`, `huggingWidth`); a video that failed before the player was listening shows "We couldn’t load this video." with Try again, and Play on a failed video brings it up. Tests: `SeekBar.test.ts`, `captions.test.ts`, `calloutOverlayMount.test.ts` (since the next round: the picture's frame is CSS, so nothing is read, observed or rendered for it at mount or in fullscreen; the caption's box is measured only once the observer reports; a caption over the paused Play gives way inside the observer callback), `playerError.test.ts`.
- **Practice** (`src/components/problem/ActionBar.tsx`, `feedbackScroll.ts`, `PracticeRunner.tsx`, `FeedbackPanel.tsx`; small changes in `index.css`, `math/MathInput.tsx` and `account/Toaster.tsx`; `progress/ActivityLog.tsx`, `lib/progress/selectors.ts`): the action row held correctly after an instant jump, its height as `--app-held-h` with no room under the footer; with the keyboard open the page moves after it closes (`afterKeyboardCloses`), and a reveal that comes after the question has gone does nothing; the "Compare your work..." pointer once a question; no "No answer this time." line when every part is blank; the same time words in Practice history and the Activity log (`formatDuration`). Tests: `assessColours.test.ts` (focus), `feedbackScroll.test.ts`, `practiceFeedback.test.ts`, `mistakesToFix.test.ts`, `progressViews.test.ts`.
- **Wording** (`src/components/assessment/AssessmentIntro.tsx`, `pages/UnitTestPage.tsx`, `pages/SettingsPage.tsx`, `lib/nextStep.ts`, `pages/LessonPage.tsx`): the timed start screens' "Time limit: ... · Total: N marks" wraps only between its two parts; the untimed unit test says once that only the timed test counts toward the best result; Settings says "Settings are saved on this device." once; the end card's practice facts come from `practiceMeta`, the helper a fresh Up next bar uses (an exact count, with no tilde on it). Tests: `assessColours.test.ts` (start screens), `noSkills.test.ts`, `personalPages.test.ts`, `endCardFacts.test.ts`.
- **Site shell and content** (`src/components/layout/lazyRoute.ts`, `RouteError.tsx`; `content/mcv4u/skills/quotient-rule.ts`): the route error's Try again shows its spinner offline (`checkConnection`, at least 0.4 s); the quotient-rule Rewatch and worksheet Video label for the prime-dropped and equals-chain mistakes and the notation question reads "h'(x) = f'(x) g(x) minus f(x) g'(x), all over g(x) squared" instead of a sentence cut off with "...". Tests: `routeLoading.test.ts`, `quotient-rule.test.ts` (every Rewatch label whole, none ending in "...").

**Done Dec 6, after the browser re-check of `1aa0fe1`, not live until the next release** (the browser checks of the `1aa0fe1` build, among them the four lesson checks 182 to 185 and sweeps of every route, of the practice sets and of the printed sheets, found the problems below, each confirmed by a skeptic. Six areas fixed them, each with tests, an adversarial reviewer and a repair round for what the review found. Site code only: no server or pipeline change. No fixer ran a server, a build or a browser, so none of it is checked on a build yet: the checks to run are in "For the release of these rounds" below; details in sections 3, 5.4 and 5.6, `docs/LESSON_BUILD.md` sections 4 and 7, `docs/REDESIGN.md` section 6, `docs/REUPLOAD.md` step 4 and `docs/ANALYTICS.md`):
- **Job pages and the admin home** (`src/admin/jobStatusText.ts`, `parts.tsx`, `JobDetail.tsx`, `JobsList.tsx`, `home/homeModel.ts`, `home/HomePage.tsx`, `AnswersForm.tsx`, `ExtrasEditor.tsx`, `report.ts`): a dry-run publish (step `dry-run` or `result.dryRun`: `isDryRun`, the server's `wasDryRun` test) reads "Dry run", never "Published": an outline badge on the job page and in both Jobs list layouts (`StatusBadge` takes the job and uses `jobStatusInfo`), a file icon in a hollow tile in the home page's Recent activity, "Dry run passed: nothing was published." in Review, "It was a dry run, so nothing was published." under the preview, no Lesson link, and "30 days after the dry run" once its files are deleted (the Step column still says `dry-run`). The Board examples intro says when the worker still checks them (`answersCheckText`: while it processes the recording, then again as it publishes; nothing once the job is published, rejected or failed), and chapters and callouts offer Now and "Play from" only once the job has a preview (before it: "Once the worker has made the preview, Now copies where it is paused."; a job that will never have one does not mention it). The no-speech warning also covers an older finished-video report with no word counts and a render ratio of exactly 0 (job `b4e4a79d`; `renderNoSpeech`). Tests: `jobStatusText.test.ts` ("a dry-run publish"; the two intros for queued, ready and rejected or cancelled jobs; `b4e4a79d`'s report and its counter-cases), `home/homeModel.test.ts`, `home/HomePage.test.ts`.
- **Re-timing and mistake labels** (`src/admin/mathPlain.ts`, new; `replace.ts`, `RetimePanel.tsx`, `ReplaceVideo.tsx`, `analytics/LessonDetail.tsx`): the admin area's text-only places show content maths as plain text with readable maths, never LaTeX (`mathTextToPlain`; a fraction is bracketed so it keeps its meaning, "3/(2√x)"): the re-timing rows, their error messages, "Not in the new video" and Replace a video's list of texts that name a time (`momentLabel`; labels the server kept from before, some cut short inside their maths, are converted as they are shown, and a new base converts before `shorten`, so a label is never cut inside its maths), and the Analytics mistake label's tooltip ("Wrote (x+h)² as x² + h²"; the words now go to screen readers only). The mistake label's wrapper is `relative`, so its `sr-only` words stay inside the bar's cut-short cell, which clips them, instead of widening a 320 to 360 px page. Tests: `mathPlain.test.ts` (with "the course's own labels": the notes prompts, Rewatch labels, callouts and clock-time texts of every lesson with a video, and the generators' mistake labels), `replace.test.ts`, `analytics/tabsText.test.ts`.
- **"On the site now"** (`src/lib/stats/runtime.ts`, `index.ts`): Back or Forward to a page kept in memory waits up to 2 s (`RESTORE_WAIT_MS`) for the beat the page it replaces hands over before it decides to beat (`cameBack`), because Chrome shows that page before the other one leaves; one tab no longer counts as 2 for up to 2 minutes after a Back. A `storage` event ends the wait early, a beat handed over later is still taken, and a page that leaves again hands on the newer of its own beat and one not taken yet. An ordinary tab switch still beats at once. Tests: `src/lib/stats/index.test.ts` (Back in Chrome's order and in the others, with and without a `visibilitychange`; at once after 2 minutes on another site; the 2 s limit and a late hand-over; a page shown again that leaves before its hand-over arrives).
- **Opening a lesson on a phone** (`src/components/video/quality.ts`): Auto quality asks the browser a media query for the 900 px line (`NARROW_VIEWPORT_QUERY`, `(max-width: 899.98px)`, one list per window, listening to its `change` event, not `resize`) instead of reading `window.innerWidth`, which on a phone lays the page out; React reads it inside its commit, so at 375 px the lesson's first layout still ran there (200 to 356 ms in the `1aa0fe1` traces). That layout now runs in the browser's frame (it moves, it does not get shorter), and Auto picks the same file as before (720p under 900 px, on data saver or on 2g/3g). Tests: `video-helpers.test.ts` ("Auto quality in the browser": 320 to 899 px give 720p, 900 px and up 1080p, `innerWidth` never read, one `matchMedia` list).
- **Player** (`src/components/video/CalloutOverlay.tsx`, `Html5Player.tsx`, `SeekBar.tsx`, `seekPreview.ts`, new): the picture's frame for the title strip and the lower stack is CSS on the overlay's own size (a size container: `cqw`, `cqh` and `--video-ratio`; `FRAME`), so nothing is measured, observed or rendered for it, on opening a lesson or on entering and leaving fullscreen (the first frame of fullscreen, and the first one back, was painted at the old size). A caption gives way to the title strip while it would cover it (`useCaptionCovers`, which also handles the paused Play; with the controls up on a phone a cue covered most of first principles' strip), and that answer, like a caption's give-way to a card (`useCaptionYields`), is committed inside the ResizeObserver callback (`flushSync`), so no frame is painted with the old one. The error message is drawn over the control bar (z-20) and under a 360 px player has no icon, 12 px of padding and a 16 px title, so Try again takes a tap on a phone (under the bar, a tap there seeked or pressed Captions); the bar is inert under it, focus in the player moves to Try again (a layout effect), and Try again hands focus to the bar's Play (`flushSync`). The seek preview stays whole inside the track's ends (`previewShift`, a CSS `clamp` on its `translate`; it ran up to 35 px past the player's edge). Tests: `calloutOverlayMount.test.ts` (the frame worked out from the CSS at 1280 by 800, 2560 by 1080, a phone size and a 4:3 video, nothing read or observed at mount; a caption against the paused Play or the title strip, and against a correction card, decided inside the observer callback), `playerLayout.test.ts` ("a caption and the title strip" at 288 and 343 px; "the error message", its sums from 288 to 1920 px), `playerError.test.ts`, `SeekBar.test.ts` (the preview inside the track).
- **Showing maths** (`src/components/math/speech.ts`, `keyboard.ts`; `content/mcv4u/skills/first-principles.ts`, `related-rates-common.ts`, `related-rates-cartesian.ts`, `related-rates-similar-triangles.ts`): a spoken fraction says where it ends unless its top and bottom are each one number, letter or constant (squared or cubed at most), a `\text` word or a Leibniz part, and no power follows it, and says ", times" before a factor straight after it, so two choices of a Power Rule notation question no longer sound the same; d/dx reads as an operator; a root with an index is read by it ("cube root of", "fifth root of"). The math keyboard has an h key where t was (first principles' typed answers use h; t is a long press on x). First principles' inline limits of a bracket use plain brackets (`limOf`), and a related-rates given that is a phrase is in words (`givensStep`'s `{ words }`), so both wrap in a worksheet solution's column at 320 px. Tests: `speech.test.ts`, `content/mcv4u/skills/spokenChoices.test.ts` (new: no two choices of any practice question or Notes quick check read the same), `mathInputSize.test.ts`, `related-rates-common.test.ts`, `first-principles.test.ts`.
- **Notes and print** (`src/components/print/printFit.ts`, `WorksheetSheet.tsx`, `NotesSheet.tsx`; `pages/UnitPrintPage.tsx`, `pages/NotesPrintPage.tsx`): a notes package's footer and a lesson notes page's close the last block on paper, as a workbook's do (it printed alone on the last page of the Unit 3 notes package); checks and "Think about it" blocks have 4 px of print padding at the foot too (a speck at the top of a Unit 2 notes page); a stem stays with its first part only when that opening fits in half a page, and always keeps its graph (`keepStemWithFirstPart`; cones set 72354's solutions had a page with only a last step and the Video line); a list of choices prints one to a row, and a wide answer spans the Answers box, when its maths is too wide for half the page (`widestPiece`, `HALF_WIDTH_EM` 11.5 em; the first principles limit choices ran off the page, the cause of the Unit 1 workbook printing at about 92%); `keepNotesBlockWhole` is now the one rule for which notes blocks print whole. Every change is print-only. Tests: `printSheets.test.ts`.
- **Practice and the route error** (`src/components/problem/SessionSummary.tsx`, `PracticeRunner.tsx`; `components/layout/RouteError.tsx`): the end-of-set summary (practice, review and the untimed unit test) focuses its score without scrolling, so `finish()`'s smooth scroll to the top is no longer cut short (it opened 80 to 96 px down with the back link under the header), and a set finished by leaving the page scrolls to the top at once; a repeat Try again on "This page couldn’t load." keeps the status line's exact height while it checks (`heldHeight`), so the footer no longer jumps 26 to 43 px up and back. Tests: `sessionSummary.test.ts`, `leaveSet.test.ts`, `routeLoading.test.ts`.

**Done Dec 6, after the browser re-check of `243ea7b`, not live until the next release** (that re-check passed every item of the round above and a sweep of 184 route loads with no problem; it found the five below, each confirmed by a skeptic; fixed with tests and an adversarial review, the content area's second review done by hand because the subagent usage limit was reached; not checked on a build):
- **"On the site now"** (`server/stats.ts`, an API change): beats are kept with their arrival time to the millisecond and counted after now minus 120 s, so one steady tab no longer reads 2 for up to 1 s after each beat (one-second slots held 121 s); at most 100,000 kept. Tests in `server/stats.test.ts`, including the strip's oldest bar.
- **Player** (`Html5Player.tsx`, `raiseError`): when the video fails while a button the error message removes has focus (the poster's Play, Resume or Start over, a card's close), focus moves to Try again instead of dropping to the page. Tests in `playerLayout.test.ts` and `playerError.test.ts`.
- **Content** (`content/mcv4u/skills/*.ts`, `lessons/*.ts`, `skills/studentText.test.ts`): the cones feedback no longer shows raw `\frac{1}{2}` (it is in maths now); log and ln stems use plain brackets so they wrap at 320 px (first principles' `limOf` idea); every bare "he" or "his" with no person named now says "the teacher" or neutral wording, in skills and in lesson text (notes print with no video). New sweeps over every generated text and every lesson block: no LaTeX outside maths, no bare pronoun.
- **Not changed, the owner's call:** on question sheets a student's work can now print at the foot of one page with its "(a) What mistake did the student make?" at the top of the next (the trade-off of keeping a stem with its first part only when the opening is half a page or less). Unit 1 packages have more pages now that they print at full size.

**Still to do from the Dec 6 rounds** (low; none blocks the release):
- The maths tie keeps a full stop, comma or bracket on the formula's line, but a trailing hyphen or letters after a formula ending in a power, root or fraction may wrap on their own (no content has that shape today; 5.6).
- Hovering a Mistakes row on My progress underlines only the last box of a formula in its headline (section 3, 5.6).
- The on-screen log key replaces a selection instead of wrapping it (5.6).
- The unit page's lesson row still builds its practice facts ("N questions · ~M min") in its own code (`unit/UnitLessonRow.tsx`); `practiceMeta` in `lib/nextStep.ts` is the shared helper the end card and Up next use. The wording matches today; `endCardFacts.test.ts` pins `practiceMeta`'s count, not the unit row's.
- No per-IP ceiling on failed sign-ins across different usernames: the limit is per username per IP, by design (11.1 #16).
- Not changed, seen by the fixers: the admin's own messages keep straight apostrophes (`src/admin/adminApi.ts`), where student text is curly; the end-of-set summary says "4 min 12 s" where both progress lists say "4 min" (older than this round); the job page's Heartbeat row on an approved job shows the processing run's last heartbeat. Untested with a screen reader: names built from a prompt with KaTeX (the "Play from" button's description in `CalloutList.tsx`, a part's section in `ProblemCard.tsx`, the choices' radiogroup) may leave the maths out, as the Mistakes headlines did.
- Closed by the second Dec 6 round: the Unit 1 workbook package printing at about 92% scale (the cause was the first principles limit choices, now one to a row on paper; full size still to confirm in a print), and the lesson's first layout inside React's commit on a phone (`quality.ts`; its 375 px trace still to run).
- From the second Dec 6 round, "On the site now": when the page a Back replaces takes more than 2 s to hand its beat over, the page shown again goes by its own older beat, so the tab can still count twice for up to 2 minutes (the late beat is still taken, never left behind); when nothing is handed over, the first beat after a Back comes up to 2 s late (`RESTORE_WAIT_MS`).
- From the second Dec 6 round, the player: on a phone, while the controls are up during a lesson's title strip (first principles: 0 to 8.6 s), a two- or three-line caption is hidden until the controls hide (1.4 to 3 s), the same rule as for a card or the paused Play. The player's own shortcut keys (k, the arrows, f, c) still act while the error message is up (they act on the player, not the inert bar; nothing harmful on a failed video). The frame has no fallback for a browser without container units (every browser Tailwind v4 supports has them, shipped with the container queries the whole player is laid out by).
- From the second Dec 6 round, print: a question whose opening is estimated over half a page (most "What mistake did the student make?" questions and the long related-rates word problems) may now end a page with its stem and start the next with its first part, which no print has checked yet (release list below); display maths in a solution's steps is not measured for width, so something there could still be wider than the page; the notes' own quick-check choices still print two to a row (`print:grid-cols-2` in `NotesSheet.tsx`; no overflow was reported there).
- Seen by the second round's fixers, not changed: on a job that can't be edited but has a preview (approved or published), the chapters' and callouts' "Play from" buttons show but are disabled (they sit in the disabled fieldset; older than this round); the Mistakes log's spoken headlines (`MistakeCard`) have `sr-only` words with no positioned wrapper, as the admin's mistake labels had (their text wraps, unlike the admin's one-line bars, but no 320 px check has looked at a long one).

**For the release of these rounds** (main session; the Dec 5-6 round `6074cbe`, the Dec 6 round `1aa0fe1` and the second Dec 6 round in the working tree): the first two change server code (the error codes; `64c56f9` also holds server changes the live API `4f469d0` lacks, `firstVisit` among them; `1aa0fe1` the sign-in and sign-up limits in `server/auth.ts`), so back up, deploy the API, check it, then publish the site (7.6); the second Dec 6 round changes site code only. Before committing, `cd site && npx tsx scripts/assessment-facts.ts --check` and the full suite. Tell the owner, since students will see it: a short tied formula at the end of a line may now split after a top-level sign such as = or + ("V =" / "πr²h,"), as untied formulas always did (`6074cbe` held them whole); its full stop or bracket still never parts from it (5.6). From the second Dec 6 round: the phone math keyboard shows h where t was (t is a long press on x); screen readers now say where a fraction ends ("the fraction 5 over 2 square root of x, end fraction") and ", times" after one, so fraction labels read differently; worksheet givens that are phrases are now in words ("the top is 24 m across", "car B leaves half an hour later"); and on a phone, while the controls are up during a lesson's title strip, a caption that would cover the strip waits until they hide. The `6074cbe` round's browser checks ran on Dec 6 on a local production build (206 checks; a sweep of every route, 168 of them at 320, 375, 768 and 1280 px and dark at 375 and 1280: 1,008 page loads, no console error and no sideways scroll, and one finding, the Implicit Differentiation worksheet's question 3 running into its [4] marks tag at 320 px, fixed in the Dec 6 round; and sweeps of the wording and of every lesson's practice set); what they found is the Dec 6 round above. Four lesson-scroll checks could not run on `6074cbe` (of the trace, only The Power Rule at 1440 px with motion on ran there; harness problems, among them Git Bash rewriting the route arguments: section 8, Local simulations), and ran on `1aa0fe1` (checks 182 to 185, below): the lesson-open trace after a click on The Derivative from First Principles and on The Power Rule from /units and a direct load of first-principles, at 1440 and 375 px, motion on and reduced; first-principles' title strip, cards and captions before Play and frame by frame after the first Play, at 1440, 768, 375 and 320 px; the same title strip, captions and cards on the picture's edges in fullscreen at 1280 by 800 and 2560 by 1080, and back in place after leaving fullscreen; and a lesson middle-clicked open from /units at 1440 px, then switched to and played, with its title strip and captions in place on the first Play. Two admin checks the server checker could not run (it had no admin session) passed later on Dec 6 in the job-review simulation as an admin: saving a job's chapters answered 200 in light and dark, and an upload cancelled before it finished showed its job as rejected (upload cancelled). One more is still to do: the right-edge fade over a classic Windows scrollbar, which headless Chrome hides (a person on desktop Chrome must judge it). Real paper and a real phone are still unchecked. The Dec 6 round's checks, run on Dec 6 on a local production build of `1aa0fe1`: on /account, sign out (online, and offline through "Sign out anyway"), then sign in and sign up, at 1440 px light and 390 px dark, with focus on the h1 each time and the title in view; focus staying on "Resetting…" during a slow reset; /admin#/jobs at 768 px (sidebar open, and as the icon rail), 1024 and 1440 px, and the Analytics mistake labels; three full loads in one tab within 2 minutes leaving "On the site now" at 1; the lesson trace above; captions on two- and three-line cues at 320 to 667 px and after turning the phone, the seek preview's raised powers, and a lesson opened offline; the practice row after instant jumps at 1280 by 900 and 1280 by 700, and a right answer with the keyboard open at 640 by 900 and at 390 by 844 by touch; the Unit 2 workbook, the Unit 1 to 3 workbook solutions, Two Cars and the cones sheets printed from that build; on a real phone, a long press on the math keyboard's log key (log base 10 and plain log), and log, 7, right arrow, x marked right (it passed on `1aa0fe1` at 390 px with touch emulation, the long press by touch and by mouse; a real phone is still to do). Every one run in the browser passed but for what the second Dec 6 round fixes (above); the four lesson checks 182 to 185 ran (what they found is in that round too); 20 wrong sign-ins sent at once gave exactly 10 × 401 and 10 × 429, with `Retry-After: 600`; a sweep of 175 routes (1,050 page loads) gave no console error; and the worker's dry run of the Sim demo lesson passed on `1aa0fe1`. **The second Dec 6 round** is checked by tests and reviewers only (no fixer ran a server, a build or a browser); its checks, to run on a build of it before the release: the lesson-open trace at 375 px after a click on The Power Rule from /units (no Layout event with a JS stack from `quality.ts` under `commitHookEffectListMount`); first principles' caption against its title strip at 320 and 375 px after the first Play with the controls up; entering and leaving fullscreen frame by frame at 1280 by 800 and 2560 by 1080 (no frame at the old size); a lesson opened offline, Try again by tap at 320, 390 and 600 px and at 667 by 375 and 844 by 390 (`elementFromPoint` at its centre is the button), and by keyboard (focus on Try again, then on the bar's Play); the seek preview at both ends of the bar at 320, 390, 1280 and 1440 px; "On the site now" after a Back (full load /units, full load /settings, wait for its beat, Back 6 to 8 s later: the count stays 1 and `tangent.stats.beat` is gone within a few ms); a dry-run job on its page, in both Jobs list layouts and in the home page's Recent activity; the Analytics mistake labels at 320 and 360 px (no sideways scroll, the tooltip in plain maths); a replacement job's re-timing rows and Replace a video's list of texts that name a time (plain maths); /practice/product-rule at 390 by 844 with motion on (7 wrong, the 8th right, See results: the page ends at y 0), and a set with every question answered left for another site, then Back (the summary at y 0); a repeat Try again offline at 375 and 1280 px (the footer does not move); at 320 px the related-rates-similar-triangles solutions, the related-rates-cartesian solutions with seed 67305, the derivative-from-first-principles solutions with seeds 33333 and 88888, and `/print/unit/derivatives?kind=workbook-solutions`; the math keyboard's h key, and t on a long press on x; and printed from the build: cones (related-rates-similar-triangles) set 72354, questions and solutions, the Unit 1 and 2 workbook and workbook-solutions packages and the Unit 1 to 3 notes packages, with their page counts, no sparse or footer-only page, no speck at the top of a Unit 2 notes page, and the Unit 1 packages and the first principles sheet at full size (`scrollWidth` equal to the page width).

**Still to do from the Dec 5-6 round** (low; none blocks the release):
- `site/src/content/mcv4u/lessons/related-rates-similar-triangles.ts` still shows students "the class proves the ratio with similar triangles" (about line 299); "a test may ask you to prove the ratio ..." would match "your class’s" elsewhere.
- The unit test and exam pages still plan their test while the start screen renders (`unitTestBlueprint`/`examBlueprint` in `useMemo`); `unitTestFacts`/`examFacts` from `content/assessmentFacts.ts` give the same numbers.
- First-load size, measured: `components/assessment/copy.ts` importing `keepTogether` from `../home/keepTogether` instead of `../home/testRows` takes about 48 KB raw (16 KB gzip) and the answer checker out of every page's first load (with the b-to-the-x change already made). Bigger next steps: the skill generators (about 413 KB raw) and the lesson notes (about 191 KB raw) in the first load.
- `lib/stats/pages.ts` counts the review page view of an old `?lessonId=<id>` link twice (once before the redirect); resolve the id first.
- The admin dashboard's own sign-outs (`AdminPage.tsx` `signOutHere`, `AdminShell`) don't ask about progress that hasn't synced.
- The lesson page's "N questions to learn from" card counts every wrong answer in the lesson, blank and fixed ones too, not My progress's to-fix count.
- The results pages still explain "R (below 50%)" (`problem/ontario.ts`), where the start screens, home and unit pages say "Below Level 1".
- A rare reset race: the reset confirm opened signed out, a sign-in in another tab, then Reset here clears the device without signing out (nothing is lost: the next sync brings it back, but the toast says it was reset). And right after a sign-up whose first upload failed, Sign out asks even with no progress.
- `CalloutOverlay`'s caption and card hooks still measure during playback when a cue or card first shows (small; not at page open).
- Owner's call, not changed: the print toolbar is never pinned on phones under 640 px; the related-rates worksheets now say "Give exact answers, or round to two decimal places." (the other honest option is exact answers only on paper).

**Done Nov 15** (tell the owner what changed when it ships):
- Full check on `004b8d7` and `4694323`, then on `70298c8` (all passed).
- The 5 Unit 3 clips ingested; The Number e and The Natural Logarithm built (`70298c8`, not published).
- `8ecb336`: `ingest.py` prints `NOT IN MANIFEST` for unlisted videos in a footage zip.
- `4694323`, published: no course code in the worksheet and review links, "All units" buttons instead of "Browse courses", Settings hides "Video quality" on the static site, the stale quotient-rule comment and EDL labels, and the doc refresh (ARCHITECTURE, both READMEs, LESSON_BUILD, the `assessments.ts` comment).
- `70298c8`: the "not on the site yet" lines in the aˣ and logₐ x notes now point to the new lessons.
- Nov 15-16, owner's request ("fix that"): the typing trap. The checker rereads powers of numbers and of e that the answer box ended too early (3^2x) or too late (e^(3x)(6x+7) with no →), so correct answers typed the natural way are marked right (4.1, Unit 3). The e lesson's bracket tip, which caused the second trap, is gone. The same commit takes "The derivative is itself." out of the e rule box, because it gave away the first blank on the printable blank notes.

**Still to do:**
1. **Memory notes:** rewritten on Nov 14 to match this file (project, footage, UI, deployment, plus a new working-style note). Keep them in step when facts change.
2. **Done:** `docs/curriculum/RECORDING_PLAN.md` statuses and `COURSE_MAP.md` totals and Video column match the 14 published lessons. Keep both in step when a lesson is published.
3. **Optional dead-code cleanup (ask first):** `components/lesson/VideoLists.tsx`, `lib/search/*` (tested, no UI), `paths.search`, `FEATURES.universityCourses`, `lessonNumberOf`.
4. **Optional, with OK:** change the Pages repo description, which contains "(MCV4U)".
5. **Done Dec 2026 (engine quirk):** `\ln 3(...)` still parses as ln(3·(...)), but the checker now also tries (ln 3)(...) when the answer as typed is wrong (`engine/lnReadings.ts`, 5.6), the typing tip moved out of the stems into the screen-only `Problem.tip`, and the parser itself was left alone, so the differential test is unchanged.
6. **Done Nov 16:** the progress body limit is 4 MB (5.8), above the 2.6 MB a full history measured.
7. **Small issues from the Nov 15 live check.** Fixed Nov 16 at the owner's request ("fix these"):
   - screen readers said "times of (" before any bracket after a letter: `speech.ts` now says "of (" only after a function name (\ln, \sin, f, g, h, P, V, d, any letter with a prime, also after its own ^ or _);
   - one video moment showed as two times a second apart: the practice "Rewatch" link now uses the video clock in `components/ui/format.ts` (rounds down), like the lesson page and the player; the test timers keep their own clock;
   - on a phone a correction card covered the big play button while paused: the button now steps aside while a correction or key-step card is up (unless it has keyboard focus); the control bar, always up while paused, has its own play button.
   Follow-ups from the live check of these, fixed in `8041bee`: f^{(3)}(x) is read "f third derivative of (x)" (it sounded like the "f cubed" distractor), and a big play button kept for keyboard focus is drawn above the card.
   Still open, ask the owner first: spoken powers never say where they end ("e to the power minus x plus x squared" could be e^(-x) + x² or e^(-x+x²)), and letters run together ("2xe to the power 2x"). Since the second Dec 6 round a fraction says where it ends unless its top and bottom are each one number, letter or constant (squared or cubed at most), a `\text` word or a Leibniz part, and no power follows it ("the fraction ..., end fraction", 5.6); powers outside a fraction still do not, and neither does the inside of a root ("square root of 2x plus 1" can be √(2x+1) or √(2x)+1). (`deploy-pages.mjs` now also checks the total: done Nov 16.)
8. **Done Nov 25: the browser check of the dashboard, then fixes (`bdff3c8`, live: API on the VM, Pages `616b9b1`).** It replaced the Nov 19 claim that every section had been checked at 320 and 375 px in both themes, which was more than was done.
   - **Measured with content loaded:** this used the local rig (section 8), seeded with 7 accounts, counts from 14 test browsers, and 7 jobs. Those were ready, failed, queued and rejected new lessons, plus one replacement with 40 re-timing moments and report.json files. Each page was checked for elements past the screen edge, and the light pages for text contrast.
     - **Site build, dark:**
       - 1024 px: home. Top lessons (37/35/33/31/30 opens) and Quick stats matched the seed exactly.
       - 375 px: Jobs, three job pages, New lesson, Replace a video (list and one lesson), and every Analytics view (Overview, Lessons, a lesson page, Tests, Skills, Accounts, Site).
       - 320 px: the same pages plus home.
     - **Site build, light:**
       - 375 px: every page above.
       - 320 px: Analytics Site and the not-an-admin gate.
       - 1024 px: every Analytics view, the not-an-admin gate, New lesson during an upload, the session-ended prompt.
       - 768 px: home, Jobs, Analytics Lessons, the replacement job page.
     - **API host's own build** (`ADMIN_SITE_URL` empty):
       - Dark, 1024 px: home.
       - Dark, 375 px: home, Jobs, a job, New lesson, Replace (list and lesson), the six Analytics tabs.
       - Light, 1024 px: home, a failed job, Analytics Lessons.
       - After the fixes: its own sign-in form and home at 375 px.
     - **Gates:** the signed-out gate, sign-in, the not-an-admin gate (1024 and 320 px), and a non-admin's site menu (no Admin dashboard). After the fixes: the stale-flag case (a second tab set `admin: true`; after the gate the menu dropped the item) and the live site's signed-out gate at 375 px.
     - **Uploads** (chunk PUTs slowed to 8 s in the page): the upload carried on through View site and /units. Site-menu Sign out mid-upload: before the fix, no prompt and a 401 on the next chunk; after it, one prompt. "No" kept the upload going; "Yes" paused it and no chunk went out. Also checked: the dashboard menu's Sign out, Continue after signing in again, a fresh tab's "Choose the same file to continue", Discard, a pause during "Starting" (the upload was created, nothing was sent), and a stale saved upload of a finished job (cleared on load, shown as Uploaded).
     - **After the fixes:**
       - Axis labels: no overlaps at 1024 and 320 px for 7 days, 30 days, 90 days, school year and all time.
       - Tooltips: inside the plot at 5%, 45% and 97% across.
       - Tab strip: the current tab is in view on direct loads at 320 px.
       - Job pages at 320 px: re-timing rows give their text 178 px (was 66), and report.json values 199 px (was 7).
       - Long filenames wrap.
       - Session ended mid-edit: the prompt appeared and the typed note survived signing in again.
   - **Fixed in `bdff3c8`:** chart axis labels (overlapped at 1024 px in two-column layouts, at 768 px, and at 320 px); chart tooltips (cut off at the screen edge on phones); the Analytics tab strip (current tab off screen); site sign-out during an upload; a pause during "Starting"; a stale "Unfinished upload" after a reload during the final check; the server's cancel during the final check (now 409 `upload_busy`); a session ending mid-use (dashboard and drafts lost); the stale admin flag; the two account checks run back to back (about 35 s when the host hangs); re-timing rows and report.json facts at 320 px; long filenames; and the admin build's dev URL comment. A read-only code audit found these alongside the browser check, skeptics confirmed each one, and every fix had two reviews.
   - **The low leftovers, fixed the same evening in `3434537` (owner: "Yes, fix them"; live, Pages `8b47eeb`).** A workflow built each fix (two reviews each, a skeptic on every review point), then each was checked in the browser on the local rig with test data:
     - Home status dots: Ready for review (amber 700 in light) and Rejected (a muted ring) measured 4.75:1 and 6.27:1 in light, 8.60:1 and 7.40:1 in dark (were 2.04:1 and 1.57:1 in light).
     - Checkboxes and radios: brand-400 in dark, brand-600 in light, measured on the job page's answers form, all 41 re-timing checkboxes and the six Replace a video radios. All stay 16x16 px at 320 px (`shrink-0`; the radios used to squeeze to about 6 px).
     - Jobs on phones: below 640 px each job is a stacked item; at 320 px nothing passes the edge and every status is in view. The table is unchanged from 640 px up (checked at 1024 px). (Since Dec 6 the switch follows the Jobs panel's width, not the screen's: the stacked list in any panel under 40rem, the table from 40rem; 11.2, Dec 6.)
     - Session-ended card: with the phone sidebar open it is inert and focus can't reach it. On phones its button now wraps under the text (the text was squeezed to a few words a line), and the spacer under it is 10rem, leaving 15 px between the page end and the card at 320 px.
     - "Uploaded" notice: gone after a sign-out from the dashboard menu and from the site's account menu (after View site, with no reload in between), then signing in again.
     - API host's own build: `/admin/` sends the theme script's hash and the site and media hosts; `/api/health` keeps the old header; the saved dark theme applies after a reload with no console errors; the re-timing player loads the live Power Rule video (11:32). The flash itself was not timed, only that the script is allowed and runs.
   - **Student pages, fixed Nov 26 in `96f194e` (owner: "Yes, fix it"; live, Pages `9e749dd`):** the global rule in `src/index.css` that colours every native checkbox, radio and progress bar takes brand-400 in dark mode (`@variant dark`), and the on/off switches (Settings' two, the transcript's Follow video) fill their track `bg-brand-600 dark:bg-brand-400`. brand-400 measures 4.3:1 or more on every dark page and answer fill (was 2.5:1); light mode is unchanged. A review of that commit (a skeptic on each point) found three drawn controls it missed, fixed in `0a9a1c5` (Pages `719637b`): the picked multiple-choice letter in practice, tests and the exam (`ChoiceInput`, brand-400 with a dark letter in dark mode, 4.8:1 on the card), the chosen Settings option (`ChoiceGroup`, a brand-400 ring in dark mode; it was 1.1:1 against its group), and the math keyboard's chosen tab (MathLive draws its dark keyboard from the device setting, so `math-input.css` overrides it under that media query). The test now also reads the device-setting dark tokens, a second hand-copied block. Checked in the browser: the answer letter (dev gallery, device dark) and the Settings choices (dark); the keyboard rule only in the built CSS, since the keyboard opens on touch devices. Checked at 375 px on a local build: the Notes quick-check radio picked, right and not quite, the Settings switches and the Follow video switch, in dark (set, and via the device setting) and light; then on the live site in dark (radio and Follow video switch). `src/formControls.test.ts` reads the tokens and that rule from `index.css` itself (`test.css.include` in `vite.config.ts` lets vitest load the file).
   - **Not fixed (ask before doing):** the off state of the on/off switches is faint in both themes: the grey track (line-strong) is 1.6:1 on a light card and 1.7:1 on a dark one, and in dark the Settings switches' thumb is the card colour, so it is 1.7:1 on that track too (the transcript's white thumb is fine). Students would see the change. Also, from 768 to about 1024 px with the sidebar expanded, the session-ended card can cover the end of a page (no spacer there, by design so far).
   - **Not checked:** the signed-in dashboard on the live site (the owner signs in); 1440 px; a real slow network (simulated in the page); a real upload through the worker and the pipeline; keyboard-only use and screen readers this time; the timeout when the API host hangs and the cancel during a long final hash (unit-tested only); the light theme on the API host's build at phone width.

### 11.3 Waiting on the teacher (the owner relays)

Nov 28: the owner says the teacher is no longer a partner ("its just me"); ask the owner whether any item below still stands.

- **Admin account:** no longer needed: the teacher is not a partner since Nov 28, and his name is off `ADMIN_USERNAMES`; only the owner's admin account uses the dashboard. The dashboard has been on the site since Nov 19: after that, sign in on the site and pick "Admin dashboard" in the account menu (https://stayonthetangent.ca/admin).
- **Product Rule Example 1 re-record.**
- **The recordings in 6.5,** Equations of Tangents first, plus the class-test add-ons.
- **No e or ln re-record is needed.** The owner may already have asked the teacher about IMG_7724 after Nov 6; tell him to call that off.

Nothing new is on Drive: no file created after 2026-11-06T02:36:25Z in the three video folders or the course Drive (re-checked Nov 14), and no Unit 4 or later footage.

---

## 12. Where to start next (in order)

(As of Dec 1: the live site runs `ddd525e` (Pages `2a7ac4d`) and the API `4f469d0`. Section 0 records any later release.)

1. **Verify** with the section 13 checklist (expect Pages `2a7ac4d`, or the later deploy in section 0).
2. **The owner's next request comes first.** Unless section 0 says they are out, the Dec 5-6 round (`6074cbe`), the Dec 6 round (`1aa0fe1`, browser-checked) and the second Dec 6 round are next: commit the second Dec 6 round, run its checks on a build of it, then release all three (API first, then the site; 11.2, "For the release of these rounds"). The dashboard browser check, its leftovers and the student-page controls in dark mode are done (11.2 #8); its "Not fixed" item (faint off-state switches) needs his OK, and its "Not checked" list says what is still unseen.
3. **Waiting on the owner or others:** the first real dashboard lesson and the first real video replacement (each needs a recording uploaded and approved, with the laptop worker running in `WORKER_PUBLISH=live`); search listing (11.1 #2); cleanup of the caches (11.1 #13; the Drive zips are already gone from Downloads); a second high-school course, built once a recording for one exists (Phase E, 11.1 #15). Test length (11.1 #1) and video hosting (11.1 #3) are settled, and a second admin account is no longer needed (11.3).
4. **The teacher's message** was drafted on Nov 15 from `docs/RESHOOT_LIST.md` (the Product Rule fix, the recording list in priority order, the class-test add-ons and the filming tips). Since Nov 28 the teacher is no longer a partner, so it waits: ask the owner whether any recording plans still stand (11.3).
5. **New footage:** re-list the Drive folders (section 13). For any new clip: add it to `expected_clips.json`, ask the owner to download the folder zip, run `ingest.py` without `--once`, check `unzip -l` against the manifest, then build per `docs/LESSON_BUILD.md`.
6. **Source backup** is the private GitHub repo (11.1 #4). Push after each commit.

---

## 13. Verify-first checklist

Run these read-only checks in Git Bash before doing anything:

```bash
cd /c/Users/neele/Downloads/HighschoolVids
git status --short; git log --oneline -5; git remote -v; git worktree list
#   expect: clean, master tracking origin/main, origin = https://github.com/neelesh-7/Tangent.git, one worktree
gh auth status                                   # neelesh-7
gh api repos/neelesh-7/neelesh-7.github.io/pages/builds/latest --jq '.status + " " + .commit[0:7]'
#   expect: built 2a7ac4d (Dec 1), or a later deploy recorded in section 0
curl -sI https://stayonthetangent.ca/ | head -3  # 200
curl -s https://api.stayonthetangent.ca/api/health   # {"ok":true}
curl -sI https://api.stayonthetangent.ca/admin/ | grep -i '^location'   # https://stayonthetangent.ca/admin
curl -s https://stayonthetangent.ca/robots.txt   # Disallow: / (until the owner decides)
curl -s -o /dev/null -w '%{http_code}\n' -r 0-1023 https://stayonthetangent.ca/media/videos/power-rule-720p.mp4   # 206
curl -s https://stayonthetangent.ca/ | md5sum; md5sum deploy/site/index.html   # same hash = live matches local build
du -sh media/scratch media/previews deploy/.passlog deploy/build-check   # caches kept until the owner OKs cleanup (the Drive zips are already gone, 11.1 #13)
df -h /c                                         # free space (54 GB on Nov 15)
python -c "import faster_whisper, sympy; print('pipeline ok')"   # plain python, not -I
cd site && npx tsx scripts/measure-assessments.ts   # confirm 14 lessons and the 4.2 numbers
npx tsx scripts/assessment-facts.ts --check          # (still in site/) the precomputed facts match: "is up to date"
```

Then start the full check in the background: `bash site/scripts/check-committed.sh` from the repo root.

**Drive:** use the Google Drive connector's `search_files` with `parentId = '<id>'` and compare **createdTime** on:
- `1hQlSg1Iega1f0DlzTP71UVTF82UqeiPW` (Unit 1 videos): 15 files, newest createdTime 2026-11-04T18:53:14Z (modifiedTime up to 18:57:41Z).
- `1lK6Vv1kzf00f9082v9OMVIjTWSmj9oc6` (Unit 2): 14 files, newest 2026-11-05T23:21:35Z.
- `1ww3QQmu8ZrWUAbUq4q6MDHvOHw14BvLI` (Unit 3): 11 files, newest 2026-11-06T02:36:25Z.
- The course Drive `1tkNxS2E3c7HQQFA1-HRJqlaWoM33g391` and its unit folders (15.2), for new PDFs.

A file created later than these is new footage. Add it to `expected_clips.json` by exact size, ask the owner to download it, then ingest.

Don't run the full vitest suite in the foreground. Don't start, stop or publish anything during verification.

---

## 14. Stale docs and notes (this file wins)

| File | What's wrong |
|---|---|
| memory notes (`tangent-*.md`) | Rewritten Nov 14 to match this file. Earlier versions said Peel/GTA, timed quizzes, the rejected stripped design, `#units`, and the unsafe working-tree publish command; if you ever see those, they are stale. |
| `media/analysis/IMG_7725_443MB.json` | Says IMG_7724 is missing and to ask the teacher. It isn't missing. (`docs/RESHOOT_LIST.md` was corrected on Nov 14.) |
| `media/pipeline/expected_clips.json` | Missing the 5 Unit 3 clips. |
| `docs/research/PARITY_PLAN.md` "OWNER DECISIONS" item 3 | Lists "challenges can raise a skill to Mastered" as the owner's decision. It was not his. |
| `site/docs/ARCHITECTURE.md` | Its site map is a short summary (brought up to date Dec 6; section 3 and `docs/REDESIGN.md` win). Its builder ownership table is historic. |
| `docs/curriculum/METHODS_AND_NOTATION.md` §9 | The tangent-skill notes predate removing the tangent parts. (`COURSE_MAP.md` and `RECORDING_PLAN.md` match the 14 published lessons, 11.2 #2; their skill ids and planned board examples are still the Nov 4 proposals.) |
| `docs/curriculum/TEST_FORMAT.md` §3-4, `docs/research/PARITY_PLAN.md` body, `reports/...mastery.md` | Superseded by the owner overrides at the top of each (no quizzes, 30 and 90 min, no teacher tools, the Drive outline, no cities). PARITY_PLAN's "Try again" and tiered feedback (WP1.4) and `docs/research/khan-content.md`'s Try again are superseded too: every Check now shows the full feedback at once, with no second try (owner, message 1; section 3, Practice). |
| `course.ts` summaries | Resolved: the e and ln lessons' summaries describe their videos (since `70298c8`), and since Dec 2026 each published unit's summary names only published lessons (`unitSummaries.test.ts`). |
| Lesson notes in `derivative-of-b-to-the-x.ts` and `derivative-of-log-b.ts` | Resolved in `70298c8`: they point to The Number e and The Natural Logarithm. |
| `site/ops/oracle-vm/README.md`, "The admin dashboard on the site" | Its three-step release order was for the first such release (Nov 19, done); `tangent.service` already has `ADMIN_SITE_URL`, so later releases need `--setup` only when a unit file changes (7.6). |
| Commit messages `ccf21eb`, `0d7dd2e`, `6fb5759` | Recording dates are slightly off (higher-order, balloon and cars were recorded Nov 4; the chain clips Nov 3). Cosmetic. |

---

## 15. Appendix

### 15.1 Commit timeline (EST)

| Commit | When | What |
|---|---|---|
| 39b9442 | Nov 4 14:58 | Scaffold |
| 9a35fbc | Nov 4 15:29 | Platform (server, engine, practice/quiz UI, progress, accounts) |
| 00e76be, 6fe227f | Nov 4 15:33-15:35 | Contracts, real lesson files |
| 2254645 | Nov 4 19:10 | First Principles, Power Rule, Quotient Rule lessons; platform v2 |
| e1b34f3, 1f1dade | Nov 4 20:00 | Outline from the course Drive, quizzes removed; curriculum digest |
| dbfdbef, 06076d3 | Nov 5 03:49-04:00 | Unit tests, exam, challenges, notes and printables, progress v3; f′(a) held back |
| 87c3e6d, 8e31d20 | Nov 5 11:52-14:43 | Dev port fix; GitHub Pages deploy script |
| 4c2010f, d293a5a | Nov 5 15:46-16:03 | Stripped redesign (later reverted) |
| d6e9747, 639c236, c475a9e | Nov 5 20:33-22:32 | Contact email and the teacher's name spelling; ingest.py; Node import fix |
| 45e8009, 02576c4, 881bd57 | Nov 5 23:11-23:17 | Original design back; How it works removed; LESSON_BUILD.md |
| f666c3b | Nov 5 23:27 | Worksheet-matched practice for the first 3 lessons |
| 87f7db9, cecd4b2, 8f6e99f, 12baee7 | Nov 6 00:05-00:34 | No cities or codes; publish only referenced videos; slug URLs; CNAME |
| 6fb5759, 7a48b81, ccf21eb | Nov 6 00:44-01:06 | Product and Chain Rule; coverage rule for tests; Higher-Order and Implicit |
| 0d7dd2e, 611273f, c682fba, 6f27f51, f752ac6 | Nov 6 01:18-01:55 | Related Rates ×3; Unit 3 aˣ and logₐ; reshoot list; exam check at 120; differential test |
| ab43bbe, 654bfb8, 004b8d7 | Nov 6 02:03-02:52 | Owner's page list; headline and no em dashes; Units page (last deploy `e6b8bda`) |
| cce586f | Nov 14 02:04 | Publish and check scripts in the repo |

**Deploy commits in the Pages repo (EST):**
- `9af02a1` Nov 5 14:38
- `a7a9893` 15:48
- `fb9c603` 16:03
- `cb91131` 20:33
- `9b525b3` 23:12
- `03810db` 23:14
- `a675f74` 23:28
- `2bf5792` Nov 6 00:15
- `4fe1baa` 00:34
- `98e1267` 01:05
- `ab35b4a` 01:36
- `1a5f6ef` 02:04
- `6b3a017` 02:45
- `e6b8bda` 02:52

### 15.2 Drive ids

**Video folders (the teacher's, shared with the owner):**
- Unit 1 "highschool calc videos " (the name ends with a space): `1hQlSg1Iega1f0DlzTP71UVTF82UqeiPW`
- Unit 2 "highschool calc unit 2": `1lK6Vv1kzf00f9082v9OMVIjTWSmj9oc6`
- Unit 3 "highschool unit 3": `1ww3QQmu8ZrWUAbUq4q6MDHvOHw14BvLI`

**Course Drive** (worksheets and tests; defines the outline): `1tkNxS2E3c7HQQFA1-HRJqlaWoM33g391`

| Unit folder | Id |
|---|---|
| 1. Derivatives | `1IgbpiLuV5obPFJNokOj0F8TV2PwuRWU8` |
| 2. Related Rates | `1SfNwTxdURKIeaWn1MXTeqLD2QhdRJDwe` |
| 3. Derivatives of Logarithmic Functions | `1oe61JZkSmZvJDyuT5ZX11PcPhZ0rfggT` |
| 4. Optimization | `10X5n7fM9V1obhm5YqPujIx8Mse8WEdra` |
| 5. Curve Sketching | `1XKDVgB3r28K3_4GXjEDtYysqg1C6H_ea` |
| 5.5 Trig | `1awJyAWaEE-Qjg9AR-ZVHlkJsG3MkZBeK` |

**Tests folder** (the owner's "these are all the tests"; the memory notes call it "Extra Calc Tests"): `1-NYOQSLZXwG4nfkL2TEO-AMPDV8es_xT`. In Drive it is titled **"CALC"** (owner `nathanhuang314159314159314159@gmail.com`, subfolders such as "calc set 1"), so a title search for "Extra Calc Tests" won't find it. Already digested in `docs/curriculum/extra-*.md`.

**Owner's private backup copy** (ignore in searches): My Drive `HighschoolVids` `1jmWqzidQEGOyy3ID0rT3Uvg6itqt6xX6`.

### 15.3 Downloads zips (no longer in Downloads)

These 10 Drive zips (15.13 GB) were in Downloads on Nov 14 and are gone by Dec 1 (no session here removed them). Every clip in them was ingested and matched to the manifest on Nov 15, the 5 Unit 3 clips included, so nothing is lost: the raw footage is in `highschool calc videos/` (6.3). If a clip is ever needed again, download it from its Drive folder (15.2).

- `highschool calc videos -20261104T174857Z-1-001.zip` (first batch)
- `highschool calc videos -20261106T033032Z-1-001...004.zip` (Unit 1 and the update)
- `highschool calc unit 2-20261106T033044Z-1-001...003.zip`
- `highschool unit 3-20261106T033059Z-1-001.zip` (1,626,924,773 bytes) and `-1-002.zip` (1,168,871,017 bytes)

Downloads also holds unrelated zips of the owner's (Formula.zip, OneDrive, Photos and others). Leave them alone.
