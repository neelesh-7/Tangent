# Building a lesson from the teacher's raw clips

How a recorded lesson goes from raw iPhone clips to a published lesson on the site. Follow it for every new lesson. The three Unit 1 lessons (first principles, power rule, quotient rule) are the worked examples. Copy their patterns rather than inventing new ones.

## 0. What is already done for you

`media/pipeline/ingest.py` filed the clips listed in `media/pipeline/expected_clips.json` (matched by exact byte size) under `highschool calc videos/<unit-dir>/` and ran `prep.py` and `transcribe.py` on them. It files only manifest clips. Any other video in a footage zip that isn't filed yet gets a `NOT IN MANIFEST <zip>: <file> (<bytes>)` line in its output instead; read those lines, because a clip missing from the manifest is otherwise never prepared. After an ingest, compare `unzip -l` of each footage zip with the manifest to confirm that every video in it was either filed or deliberately left out. For each clip id (for example `newbatch3_274MB`, `IMG_7713_1159MB`), `media/work/<clip>/` holds:

- `probe.json`: duration, fps, rotation, and the source file path.
- `audio.wav`, `silence.json`.
- `frames/t<sec>.jpg`: one frame every 5 s, 960 px wide.
- `sheets/*.jpg`: contact sheets, 12 frames each with timestamps. Read them with the Read tool to see the board.
- `transcript.json` and `transcript.txt`: Whisper large-v3-turbo, with word timestamps.

Whisper mishears maths ("x squared" and "x to the 2" are fine, but it gets fractions, signs and "prime" wrong). The board is the authority. For anything unclear, look at the frames, or extract a sharper frame with `ffmpeg -ss <t> -i <source> -frames:v 1 out.jpg`.

## 1. Analyse each clip → `media/analysis/<clip>.json`

Use the same shape as `media/analysis/IMG_7685_369MB.json`:

- `clip_id`, `lesson`.
- `summary`: what he teaches, every example with its final answer, and every slip.
- Per-event notes with source times: chapter starts, board lines, verbal slips, board slips and their fixes, false starts and retakes, dead air, asides to cut, and moments when he walks out of frame or blocks the board.

Check every board answer yourself, with SymPy for anything non-trivial. A wrong answer on the board needs a `correction` callout.

Each worked example goes in `examples[]` with `problem_latex` (the function, e.g. `P(x)=(x^2+1)(3x^3-x)`) and `final_answer_latex` holding the **corrected** answer (`P'(x)=15x^4+6x^2-1`); what the board showed, if different, goes in `board_answer_latex`. Then run, from the repo root:

```
python media/pipeline/check_answers.py --analysis media/analysis/<clip>.json
```

It must report 0 failed. It checks every `=` segment of a derivative answer (`f'(x)`, `y'`, `y''(1)`, `f^{(3)}(x)`, `dy/dx`, `d^2y/dx^2`, implicit `dy/dx`) against SymPy's derivative of the problem's function. Anything else (related-rates `d/dt` answers, tangent lines, `m = 3`) is listed as **skipped**, never passed: check those by hand. So is a statement with any segment it cannot read (a `\lim` line is worked out first; one with `f(x+h)` left in it is unreadable), even when its other segments passed. A checked example with such lines prints each one as `partly skipped <file>: <line>`: check those lines by hand too.

It reads the LaTeX the way the site and the lessons do: a bare `\log` is base 10; `\ln(2x+1)^{3}` and `\log_{4}(4x+7)^{2}` are the log **of the power** (write `(\ln(2x+1))^{3}` for a power of the log; `\ln(7)^{2}` of a bare number stays `(\ln 7)^2`); `\ln 7(7^{2x})` is `(\ln 7)(7^{2x})`; `2x\ln 4` keeps its `x`; `x(2x+1)^{3}` is a product.

Exit codes (all modes): 0 passed, 1 a check failed, 2 bad input (missing file, not UTF-8, not JSON, wrong shape), 3 the checker itself crashed. `--report <path>` writes the JSON report in every case; a mode with bad input or a crash has an `error` field. Output is UTF-8 whatever the console. The pipeline's Python packages are pinned in `media/pipeline/requirements.txt`; run it with plain `python`, never `python -I`.

## 2. Edit → `media/edl/<lesson-media-id>.json`

Use the same shape as `media/edl/quotient-rule.json`: `id`, `title`, `segments[] {clip, in, out, note}`, `marks[]` (chapters, examples, notes), `poster_t`, `est_duration`.

**What to cut:**
- false starts and retakes (keep the best take; Unit 1's intros took up to 12 attempts)
- long silences and dead air
- off-topic asides ("my fingers are all black now")
- plugs for videos that aren't on the site

**What to keep:**
- every teaching sentence
- his greetings and sign-offs

**Rules:**
- Never cut in the middle of a word.
- Never leave a jump that makes the maths unreadable.

A first draft: `python media/pipeline/autocut.py <clip> --id <id> --title "<title>"` writes `media/edl/<id>.json` with the safe cuts of section 7 only (dead air, earlier takes, silences at 2x), each with its reason in the segment's note, and never overwrites an EDL without `--force`. Finish it by hand.

Then:

1. `python media/pipeline/verify_cuts.py <edl>` reports clipped words. `--snap` moves the boundaries into pauses.
2. `python media/pipeline/render.py <edl> --preview` makes a fast low-quality render. Check the joins.
3. `python media/pipeline/render.py <edl>` makes the final render. It writes:
   - `site/media/videos/<id>.mp4` (1080p, NVENC; `--encoder libx264` uses the CPU, and without `--encoder` it falls back to libx264 by itself when NVENC can't start)
   - `site/media/posters/<id>.jpg`
   - `site/media/captions/<id>.vtt`
   - `media/edl/<id>.render.json` (source → final time map)

   It refuses to overwrite an existing video, poster or captions file. To re-render, add `--force`, then restore the hand-fixed captions from git.
4. `python media/pipeline/verify_cuts.py <edl> --rendered` re-transcribes the render, with `transcribe.py`'s voice filter (VAD), and diffs it against the EDL's words. When the edit holds no words it compares nothing and reports `ratio` null with `noSpeech` true.
5. `python media/pipeline/web720.py <id>` makes the 720p copy (under 90 MB): `deploy/web-videos/<id>-720p.mp4`, copied to `site/media/videos/`. Keep the `deploy/web-videos` copy.
6. **The 720p goes on the media host, not GitHub Pages** (main session only, when the lesson is ready to publish; agents never deploy, section 6). The published site is near Pages' 1 GB limit, and `deploy-pages.mjs` refuses a site over 990,000,000 bytes, so every new lesson's video plays from `https://media.stayonthetangent.ca/videos/<id>-720p.mp4` (Caddy on the Oracle VM, folder `/var/lib/tangent/media/videos`), like a dashboard lesson's. From the repo root:

   ```
   scp -i ~/.ssh/tangent_oracle deploy/web-videos/<id>-720p.mp4 ubuntu@40.233.105.205:/tmp/
   ssh -i ~/.ssh/tangent_oracle ubuntu@40.233.105.205 'test ! -e /var/lib/tangent/media/videos/<id>-720p.mp4 && sudo install -o tangent -g tangent -m 644 /tmp/<id>-720p.mp4 /var/lib/tangent/media/videos/ && rm /tmp/<id>-720p.mp4'
   curl -s -o /dev/null -w '%{http_code}\n' -r 0-1023 https://media.stayonthetangent.ca/videos/<id>-720p.mp4   # 206
   ```

   The `test ! -e` stops it from replacing a file already there (a live lesson's, or a dashboard job's): pick another media id instead. Copy it before publishing the lesson, so the site never links a video that isn't there yet. The 14 lessons published by Nov 15 keep their 720p on Pages.

**Caption rules:** fix Whisper's mistakes in the `.vtt`, and **bracket** every editorial change, for example `[denominator]`. Leave the teacher's name out of the captions (owner, Nov 28); render.py doesn't remove it, so do it by hand. render.py ends each cue 0.15 s after its last word but never after the next cue starts, and the last cue by the video's length (Dec 2026); keep it that way when you edit times, because the player shows one cue at a time and a cue that runs on hides the next. Join any number Whisper split ("1 ,800", "0 .5"). `site/src/components/video/captionFiles.test.ts` (in the full suite) fails on a split number, an overlapping or empty cue, or a last cue past the lesson's `durationSec`.

All callout and chapter times are **final-video seconds**. Map them through `<id>.render.json` and check them against frame grabs of the render.

## 3. The lesson → `site/src/content/mcv4u/lessons/<slug>.ts`

Copy the structure of `lessons/quotient-rule.ts`:

- `id`: `mcv4u.u<unit>.<slug>`. It is stable forever and used as the progress key.
- `slug`, `title`, `summary` (1–2 sentences), `status: 'ready'`, `goals` (1–4 "I can …").
- `video`:
  - `src` and `srcSd` both `https://media.stayonthetangent.ca/videos/<id>-720p.mp4`, the media host (section 2, step 6), as `make_lesson.py` writes for a dashboard lesson. Only the 14 lessons published by Nov 15 keep `src` `/media/videos/<id>.mp4` and `srcSd` `/media/videos/<id>-720p.mp4` on Pages; don't copy those two lines from them.
  - `poster` `/media/posters/<id>.jpg` and `captions` `/media/captions/<id>.vtt` stay on Pages; `durationSec`. On the home page a lesson whose video is on the media host shows its poster as its cover and has no teaser clip (`src/content/lessonMedia.ts`).
  - `chapters` (each one starts on the first words of that step)
  - `callouts`:
    - `correction` for every verbal or board slip
    - `key-step` for typeset key lines that are hard to read on the board
    - `title` for a wrong board title
- `notes`: the short key ideas.
- `notesDoc`: the written lesson, following the video chapter by chapter. Use sections; rule boxes; `example` blocks whose steps carry `{math, why}` in **his** order with `t` (the video second); `check` quick checks where every choice has a `why`; and `ponder`. It is built **only from the video**. Tips that aren't in the video must be labelled as ours.
- `skills`, `heldBackSkills` (only if a generator exists that the video doesn't teach yet), and `practice: { items, targetMinutes: 20 }`.
- `extension: true` if the class teaches it beyond the 2007 Ontario expectations (course.ts already marks the planned lessons).

No lesson quiz. Copy stays straight to the point: no taglines, badges or filler sentences. Teaching depth stays: every step and the "why" of each.

## 4. Practice generators → `site/src/content/mcv4u/skills/<slug>.ts` (+ `<slug>.test.ts`)

Copy the structure of `skills/quotient-rule.ts`: seeded `Skill.generate`, difficulty 1–3, `parts`, misconception-specific feedback, full step-by-step solutions, video links (`t`), KTCA category, marks and SymPy `meta`. Export a `<NAME>_SKILL_IDS` map and a `<name>Skills` array.

**What to ask (worksheets):**
- Practice problems must look like the class's worksheet and test problems: the same types, the same structure, similar function families and number sizes, and the same wording ("Differentiate…", "Determine dy/dx…", "Find the rate at which…").
- Sources, all paraphrased:
  - `docs/curriculum/unit-1-derivatives.md` (Day 5 product, Days 7–9 chain)
  - `unit-2-related-rates.md`
  - `unit-3-logarithmic.md`
  - `extra-*.md` (other tests)
  - `TEST_FORMAT.md`, `METHODS_AND_NOTATION.md`
  - page images under `docs/curriculum/raw/**`
- **Never copy** a worksheet or test question or function exactly. Reject them in the generator, along with the video's own board examples (see `isWorksheetQuotient` and the video-example filters).

**How to solve them (the video):**
- Every solution, hint and feedback line follows **the teacher's method from the video**: his steps, his order, his notation (for example, f and g found first and then plugged in, Leibniz layout where he uses it).
- If a handout uses another method, keep the problem *type* but solve it his way.

**What to leave out:**
- Practice only what this lesson's video teaches. Anything else stays out, and gets listed in your report.

**What prints and what doesn't (Dec 2026):**
- The stem and every part's prompt print on worksheets exactly as written, so they hold no typing instructions ("Type ln 7 as ln(7)", "Enter just what goes inside the brackets"). Put those in `tip` on the problem or the part (`Problem.tip`, `ProblemPart.tip` in `src/engine/types.ts`): the site shows it under the stem or the prompt, and paper never does. `skills/studentText.test.ts` checks every skill: no typing instruction in a stem or prompt, and every sentence of every text (stem, tip, hint, prompts, steps, labels, explanations, choices) starting with a capital.
- When a question asks for an answer in another form than the one the checker compares (a tangent line in standard form, say), set `displayLatex` on the expression answer: feedback, results and worksheet answers show it, and the check still uses `latex`.
- Keep display lines short enough for a 320 px phone: one result per line (no `\qquad` between two equations), and the givens in the step's words rather than in one long "Given: …" line, as `givensStep` in `skills/related-rates-common.ts` does. Inline maths in a sentence wraps only after a top-level binary operator or relation (+, −, ×, =, < and the like), never inside `\left( \right)` or `\text`: write a given that is a phrase in words (`givensStep` takes `{ words }`: "the top is 24 m across"), and a bracket in an inline formula with plain brackets (`limOf` in `skills/first-principles.ts`); display lines keep `\left( \right)`. A line still too wide scrolls with a fade at its edge.
- A generator that must keep only candidates the checker accepts uses `firstSound` (`skills/derivative-of-b-to-the-x.ts`, built on `src/engine/sound.ts`), never `engine/check`: a skill file must not import the checker or the LaTeX parser, which would load them on every page (`src/engine/sound.test.ts` fails if one does).
- Write each worked solution's last ∴ line so the checker reads it as the answer: `src/engine/finalLines.test.ts` types every skill's last line back into its own checker (write a bracketed form such as `(3\ln 7)(7^{3x+2})`).

**Correctness:**
- Every answer must be mathematically right.
- The engine checks answers by numeric equivalence, so equivalent forms pass.
- `meta` is SymPy syntax. Its keys mean what **your skill** says they mean, and nothing assumes `answer` is d/dx of `f`: in `first-principles.fxh` the answer is f(x+h), in the product rule `f` and `g` are the factors, in the quotient rule the function is `num/den`, in implicit differentiation it is `lhs = rhs`.
- Add every new skill to the `SKILLS` table in `media/pipeline/check_answers.py`: what each meta key means (`keys`), which part's answer each key is (`engine` checks), and its relations (`derivative`, `equal`, `differs` for planted wrong answers). The existing entries are the examples to copy.
- Then export and check every published skill (difficulties 1-3, seeds 1-40, 8 seeds per misconception target; add `--all` while your lesson isn't `ready` yet, or `--skill <id>` for one skill). The export is about 25 MB, so write it outside the repo:

  ```
  cd site && npx tsx scripts/export-problems.ts --out <temp>/problems.json
  python ../media/pipeline/check_answers.py --problems <temp>/problems.json --report <temp>/report.json
  ```

  It must report 0 failed (about 4 min for the 72 skills of the 14 lessons on this laptop; run it in the background). For every problem it compares each meta answer with the engine's own reading of that part's answer at fixed points, and checks `simplify(diff(f, x) - answer) == 0` wherever a key is a derivative. A skill missing from the table, an undocumented meta key, or a free-response part with no check is a failure. LaTeX meta (an `answer_latex`, a planted `shown_wrong` line) is read with the conventions in section 1, so write it the way the site shows it. The exit codes are the ones in section 1 (2 means the export file itself is unreadable). `python media/pipeline/tests/test_check_answers.py` tests the checker itself.

**Registering:**
- Import the array in `skills/index.ts` and add it to `mcv4uSkills`.
- In `course.ts`, replace the matching `soon(...)` entry with your imported lesson, or insert it in class order.
- Use the **Edit** tool on just your lines, never Write the whole file. Other agents are editing other units of these two files at the same time. If an edit fails because the file changed, re-read it and retry.

**Length:** `npx tsx scripts/measure-assessments.ts` prints each lesson's average practice minutes (aim for about 20) and the unit test and exam blueprints. The unit test and exam are built automatically (every skill of every ready lesson at least once). Don't change `src/engine/assessments.ts`. Report the numbers.

**Assessment facts (Dec 2026):** the home page, the unit page, the lesson pages and the header read the unit test and exam numbers from `src/content/assessmentFacts.generated.ts` instead of planning while they render. A new or changed practice makes it stale: `src/content/assessmentFacts.test.ts` then fails and prints the command, `cd site && npx tsx scripts/assessment-facts.ts` (`--check` only checks). Don't edit the file by hand. With several agents working at once, the main session regenerates it once after all of them land and commits it with the lessons; say in your report that it needs regenerating.

## 5. Checks (in `site/`)

- `npx tsc -b`
- `npx oxlint`
- `npx vitest run <your test files>` while working
- `npx vitest run src/engine/skills.contract.test.ts src/content` before you finish (with new or changed practice, `assessmentFacts.test.ts` there fails until the facts are regenerated: section 4, "Assessment facts")

The machine is heavily loaded. Run anything that might take more than about 4 minutes (full vitest, renders, x264 encodes, big SymPy sweeps) with `run_in_background` and read its output file. An agent with no output for 10 minutes is stopped. Use `--testTimeout=180000` if tests time out. Failures in files you didn't touch belong to another agent: note them and move on.

## 6. Never

- Commit, push or deploy. The orchestrator reviews and publishes.
- Touch `deploy/` (except what `web720.py` writes), other lessons' files, the site's components or pages, or `src/engine/assessments.ts`.
- Copy worksheet or test questions verbatim, or publish anything from `docs/curriculum/raw`.

## 7. The dashboard path: upload, then the worker, then a published lesson

Sections 1 to 6 are the hand path. The admin dashboard is a second path for a lesson that needs no practice yet: an admin uploads one recording, the worker on the laptop edits and renders it, the admin reviews it, and on approval it becomes a ready lesson with its video, captions, chapters and callouts (no practice, skills or written notes; add those later by hand, see "Afterwards" below).

### What the admin does (https://stayonthetangent.ca/admin, "Admin dashboard" in the account menu)

1. **New lesson:** pick the unit and the slot (a coming-soon lesson, or "add at the end of the unit"); check the title, summary and slug; choose the file (.mov, .mp4 or .m4v). It uploads in 32 MiB chunks; after a reload, pick the same file again and only the missing chunks are sent (a phone may hand over a fresh copy with another date: the page asks before using it). A wrong file can be rejected while the job is still queued, and the server deletes it. Cancelling an upload part way (`POST /api/admin/uploads/:id/cancel`) deletes what arrived and rejects the job with step `upload_cancelled`, freeing its slot and slug; its page then says "This job's upload was cancelled, so its examples can't change." (and the same for chapters and callouts).
2. **Board examples** (optional, any time before approval): pairs in the `--job` format of section 1 (`{label, kind: derivative|equal|value, f, answer, var, at?}`, SymPy syntax). The worker checks them with `check_answers.py --job` while it processes the recording, and again as it publishes. The form's intro says which check is still to come and says nothing once the job is published, rejected or failed (`answersCheckText` in `site/src/admin/jobStatusText.ts`).
3. **Review** once the job says "ready for review": the 720p preview, the captions, the first-draft edit's decisions (every cut with its reason and its time in the preview) and the SymPy results. If the render's transcript matches the edit less than 60%, a warning asks for a full watch of the preview (Whisper misheard the recording, or the render lost sync). A recording with no speech (no words in the edit) gets "No speech found in the recording: check that it has sound, and watch the whole preview before approving." instead, with nothing about Whisper or sync. A job past processing never promises a preview, captions, an autocut report or SymPy results: it says why there are none ("No preview: this job was rejected before the worker got that far.", "the job failed before the worker got that far", "the server deleted this job's files 30 days after it was published" ("after the dry run" for a dry run), or "the worker made none for this job"; `site/src/admin/jobStatusText.ts`). Add chapters `{t, title}` and correction or key-step callouts `{t, until, kind, text}` in **final-video seconds** (the preview's clock). "Now" copies the paused preview's time and "Play from" plays the preview from a row's time, so both show only once the job has a preview; while one may still come the intro says "Once the worker has made the preview, Now copies where it is paused.", and a job that will never have one does not mention it.
4. **Approve** to publish, or **Reject**. An approved job reads "Approved. Waiting for the worker to pick it up and publish it." until a worker claims it; then "Approved. The worker is building and publishing the lesson." (for a replacement, "Approved. The worker is publishing the new video.").

### What the worker does (on the laptop)

```
python media/pipeline/worker.py --check   # settings and the API host's /api/health
python media/pipeline/worker.py           # poll every 15 s, one job at a time (Ctrl+C to stop)
python media/pipeline/worker.py --once    # at most one job
```

Settings are Windows user environment variables: `TANGENT_WORKER_TOKEN` (the server's `WORKER_TOKEN`; the worker never prints it or passes it to the programs it runs), `TANGENT_API` (default `https://api.stayonthetangent.ca`), `WORKER_PUBLISH` (`dry-run`, the default, or `live`), `WORKER_ENCODER` (`h264_nvenc` or `libx264`), `WORKER_POLL_SECONDS` (seconds between polls while idle, default 15) and `TANGENT_BASH` (the Git Bash that runs `publish-committed.sh`, when it isn't the one next to git; never WSL's). After every step it posts the step to the API (that is the heartbeat; long steps send one every 5 minutes too), and it keeps its progress in `media/work/jobs/<jobId>/state.json` and the job in hand in `media/work/jobs/current.json`, so a worker stopped half way (Ctrl+C, a crash, a power cut) carries on from the last finished step at its next start. A job without a heartbeat for 30 minutes goes back in the queue, and the worker that claims it again also skips the finished steps.

An API host that can't be reached (a Wi-Fi drop, a restart) never fails a job: a progress post that doesn't get through is skipped (the next one reports again), the post that ends a job is tried for about 12 minutes, and anything else keeps the job in hand until the API answers. Before each poll the worker also puts back any files that a hard-stopped publish run of another job left in the main tree, so they can't block the next job.

**Processing an upload** (`media/work/jobs/<jobId>/` holds everything; the raw file is `highschool calc videos/uploads/<jobId><ext>`):
1. Check that the lesson can be published at all (`make_lesson.py --check` rules, below), before any download.
2. Download the raw file (resumable), check its sha256, and tell the server, which then deletes its copy.
3. `ffprobe` (no video stream: the job fails), `prep.py`, `transcribe.py`. Until each has finished once for the job, its files are made again from scratch (a stop part way can leave a short `audio.wav`, which both scripts would otherwise keep), and audio much shorter than the upload's audio track fails the job.
4. `autocut.py <clip> --id <slug> --title <title>`: the first-draft EDL. It makes safe cuts only, each with its reason in the segment's note and in the report:
   - dead air before the first word and after the last (PAD_IN and PAD_OUT from verify_cuts.py);
   - an earlier take, when a run of 12 or more words is spoken again within 90 s, dropped whole (from the start of its phrase) and the later take kept. Only when the later take says at least 60% of the earlier take's words again, in order, with at most 6 left out, and there is no silence of 3 s or more (by `silence.json`) between the earlier take's words or in the pause before the later take (that could be board writing, and the drop would cut it out whole). Otherwise both takes stay and the report lists the pair for review. The drop's reason covers every second it removes, including a pause before the earlier take;
   - silences of 3 s or more between words, and just before an earlier take that is dropped, play at 2x (`speed: 2`). Silent board writing is never dropped.

   It never cuts verbal slips, asides or plugs: those need the hand path (reject, then edit the EDL by hand as in section 2).
5. `verify_cuts.py --snap`, then `verify_cuts.py`: any cut still inside a word fails the job.
6. `render.py --out-dir <job folder>` (the 1080p render, poster and captions stay in the job folder), `verify_cuts.py --rendered` (its similarity goes in the report), and the 720p copy (web720.py's encoder).
7. `check_answers.py --job` on the board examples. Exit 1 (a check failed) is shown to the admin and the job goes on; exit 2 or 3 fails the job.
8. Upload `preview.mp4` (the 720p copy), `poster.jpg`, `captions.vtt`, `report.json` and `render.json`; the job is then ready for review.

`report.json` holds `autocut` (autocut.py's report: `summary`, `decisions[]` with `kind` trim-start, trim-end, drop-retake, keep-retake, fast-forward, keep-all or poster, `from`/`to` in source seconds, `finalT` in final-video seconds, `reason`, `review`), `verify` (`clipped`, `snapped`), `render` (`durationSec`, `encoder`), `rendered` (`ratio`, or null with `noSpeech: true` when the edit has no words; `words`, the edit's word count; `nearCut`, `cuts`, `differences`), `web720` (`bytes`) and `checks` (`ok`, `pairs`, `passed`, `failed`, `results[]` from check_answers.py).

**Publishing an approved job:**
1. Refuse if `git status` shows any change to a file the job writes, or any uncommitted or untracked file in `lessons/generated/` (index.ts imports every lesson file there): commit, move or delete it first.
2. `make_lesson.py` writes the lesson (below), then in `site/`: `npx tsc -b`, `npx oxlint`, `npx vitest run src/content src/engine/skills.contract.test.ts`. A failure fails the job and puts the files back. (A dashboard lesson has no practice, so it never makes the assessment facts stale: `assessmentFacts.test.ts` there stays green, also for the first lesson of a unit not on the site yet.)
3. **Dry run** (the default): commit the job's files on a throwaway branch `dry-run/<jobId>` of master in a temporary worktree, run `bash site/scripts/publish-committed.sh --dry-run dry-run/<jobId>` and record the staged size, then remove the worktree and the branch and put the main tree back exactly as it was. The job ends as published (step `dry-run`, `dryRun: true` in its result); nothing was uploaded, committed to master or pushed. The dashboard names it Dry run, never Published: an outline badge on the job page and in the Jobs list, a file icon in a hollow tile in the home page's Recent activity, "Dry run passed: nothing was published." in the Review panel, "It was a dry run, so nothing was published." under the preview, "Dry run: nothing was published." in the Status panel, and no Lesson link (only a live publish shows the lesson's address, step 4).
4. **Live** (`WORKER_PUBLISH=live`): the main tree must be on master, and after a `git fetch` master must be the same commit as GitHub main (push or pull first), so nothing but this lesson goes live. After the checks, master must still be checked out at that commit. The server copies the 720p preview to the media host (`https://media.stayonthetangent.ca/videos/<slug>-720p.mp4`) and the worker checks that it is served. Then it commits exactly the files make_lesson wrote (refused if anyone changed them during the checks), with the message "Publish lesson: <title> (admin job <id>)", on top of that commit, in a temporary index, and moves master to it only if master hasn't moved (`git update-ref` compare-and-swap); the main tree's index catches up for those files, so `git status` stays clean. It pushes that commit by its sha to GitHub main (gh as the credential helper) and runs `bash site/scripts/publish-committed.sh <sha>`. The job shows the lesson's address, `https://stayonthetangent.ca/course/calculus-and-vectors/<unit-slug>/<slug>`.
   - The push and the site build are each tried 3 times. If they still fail, the job stays in hand ("trying again" in its log) and the worker tries again every 5 minutes from the commit, without redoing the checks. After about an hour it gives up and the job fails: an unpushed commit is first taken off master again and the main tree put back; a pushed one is left on GitHub main, and the job's message gives the `publish-committed.sh <sha>` command to run by hand.
   - If GitHub main moved on in the meantime (a push from somewhere else), the commit is taken off master at once and the job fails; nothing is pushed or published.

### What make_lesson.py writes

`python media/pipeline/make_lesson.py --job <job.json> --edl <edl.json> --poster <jpg> --captions <vtt>` (the worker passes the job's own files; by hand, `--poster` and `--captions` default to the ones render.py put in `site/media`):
- `site/src/content/mcv4u/lessons/generated/<slug>.ts`: a `Lesson` with a "generated from admin job <id>, do not edit" header. Its id is `mcv4u.u<unit>.<slug>`, the id of the slot's `soon(...)` entry; status ready; skills empty; no practice; `video.src` and `video.srcSd` on the media host; poster `/media/posters/<slug>.jpg` and captions `/media/captions/<slug>.vtt` on the site; `durationSec` from the render map; the admin's chapters and callouts. Every value is written with `json.dumps`.
- `site/src/content/mcv4u/lessons/generated/index.ts`, regenerated: `generatedLessons`, oldest job first.
- `site/media/posters/<slug>.jpg`, `site/media/captions/<slug>.vtt`, `media/edl/<slug>.json` and `media/edl/<slug>.render.json`.

It refuses (exit 1, nothing written) a hand-built lesson's id, a slug another lesson already has (hand-built, planned in another slot, or generated in another unit), a unit that isn't in course.ts, a lesson generated from a different job (`--force` replaces it), and any of those files that already exists with other content and isn't owned by a generated lesson (a hand-built lesson's media, say). `--check` only lists the problems; `--reindex` only rewrites index.ts.

`course.ts` puts the generated lessons in place with `applyGenerated(units, generatedLessons)` (`src/content/mcv4u/generated.ts`): each one replaces the coming-soon entry with its id (same position, the plan's extension tag kept) or goes at the end of its unit. With no generated lessons the course is unchanged.

GitHub Pages carries only the poster and captions of a generated lesson; its video is on the media host, so it doesn't count toward the Pages size. `deploy-pages.mjs` prints the staged size in bytes, MB and MiB (the byte count first, which the worker reads) and refuses to publish a site over 990,000,000 bytes.

### Afterwards: adding practice by hand

To give a generated lesson practice, notes and goals, build it by hand from section 3: move it to `lessons/<slug>.ts` with the same id, slug and video (it stays on the media host), import it in course.ts in place of the `soon(...)` entry, delete `lessons/generated/<slug>.ts` and run `python media/pipeline/make_lesson.py --reindex`. Then sections 4 and 5 as usual.

### Rolling back a dashboard lesson

For a dashboard lesson that went live and shouldn't have (a wrong recording, a bad edit). The owner decides; the main session runs it, from the repo root, in this order:

1. Be on master, in step with GitHub main (`git fetch`, then `git status` says up to date). Find the lesson's commit: the worker's message is "Publish lesson: <title> (admin job <id>)" (the job's title, one line, at most 200 characters), so `git log --oneline -F --grep "(admin job <id>)"` with the job's id from the dashboard, or by the lesson file's path, `git log --oneline -- site/src/content/mcv4u/lessons/generated/<slug>.ts` (the publish is the oldest, listed last). A lesson published before Dec 2026 has the older message "Publish lesson <lessonId> (admin job <id>)", which the same `-F --grep` finds.
2. `git revert --no-commit <lesson commit>`, then `git -c user.name="Tangent" commit` with a subject ending "(owner request)" and the body ending with the Co-Authored-By line (`docs/HANDOFF.md` 2.5). The revert takes out `lessons/generated/<slug>.ts`, its entry in `lessons/generated/index.ts`, and its poster, captions and EDL files. The slot's `soon(...)` entry in `course.ts` comes back with it: the publish never removed that entry (`applyGenerated` put the lesson in its place), so with the lesson gone the slot is a coming-soon lesson again and the site stops showing it. A lesson added at the end of its unit had no such entry, so it simply goes. If the revert stops on a conflict in `lessons/generated/index.ts` (a later dashboard lesson changed it), delete `lessons/generated/<slug>.ts` if it is still there, run `python media/pipeline/make_lesson.py --reindex`, `git add` the folder, then commit as above.
3. Check it in `site/`: `npx tsc -b`, `npx oxlint`, `npx vitest run src/content src/engine/skills.contract.test.ts`.
4. Push: `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin master:main`.
5. Publish: `bash site/scripts/publish-committed.sh <revert sha>`.
6. Check live (`docs/HANDOFF.md` 7.3): `gh api repos/neelesh-7/neelesh-7.github.io/pages/builds/latest --jq '.status + " " + .commit[0:7]'` shows `built <sha>`, the live `index.html` loads the same `assets/index-*.js` as `deploy/site/index.html`, and the lesson is gone from its unit page.
7. Only then delete its video from the media host:

   ```
   ssh -i ~/.ssh/tangent_oracle ubuntu@40.233.105.205 'sudo rm /var/lib/tangent/media/videos/<slug>-720p.mp4'
   curl -s -o /dev/null -w '%{http_code}\n' https://media.stayonthetangent.ca/videos/<slug>-720p.mp4   # 404
   ```

   Not before step 6: until the new build is live, the old one still plays that file. Don't skip it either: the job stays "published" on the server and still holds `<slug>-720p.mp4`, so while the file is there a new upload to the same slot fails at publishing with `409 video_exists`.

### Replacing the video of a live lesson

The dashboard can also put a new video on a lesson that is already live, hand-built or generated: see `docs/REUPLOAD.md`. The lesson file is never rewritten; the new video goes into `lessons/video-overrides/<slug>.ts`, which `course.ts` applies on top of it.

After a video override, the skills tables stay in the hand-built video's seconds; the site maps them. The same goes for the notes examples' `t`: keep writing those times in the lesson file's own video, and the site moves each one to the new video where it is shown (`mapVideoTime` in `src/content/videoOverride.ts`). The chapters and callouts the site shows are the override's, set in the review. Don't change a replaced lesson's `video.durationSec` or `video.srcSd` by hand: the override then no longer matches its base, and the content tests fail.
