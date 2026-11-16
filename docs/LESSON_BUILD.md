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

Then:

1. `python media/pipeline/verify_cuts.py <edl>` reports clipped words. `--snap` moves the boundaries into pauses.
2. `python media/pipeline/render.py <edl> --preview` makes a fast low-quality render. Check the joins.
3. `python media/pipeline/render.py <edl>` makes the final render. It writes:
   - `site/media/videos/<id>.mp4` (1080p, NVENC)
   - `site/media/posters/<id>.jpg`
   - `site/media/captions/<id>.vtt`
   - `media/edl/<id>.render.json` (source → final time map)
4. `python media/pipeline/verify_cuts.py <edl> --rendered` re-transcribes the render and diffs it against the EDL's words.
5. `python media/pipeline/web720.py <id>` makes the 720p copy (under 90 MB) for GitHub Pages: `deploy/web-videos/<id>-720p.mp4`, copied to `site/media/videos/`.

**Caption rules:** fix Whisper's mistakes in the `.vtt`, and **bracket** every editorial change, for example `[denominator]`. The teacher's name is spelled **The teacher**. render.py already fixes "the teacher".

All callout and chapter times are **final-video seconds**. Map them through `<id>.render.json` and check them against frame grabs of the render.

## 3. The lesson → `site/src/content/mcv4u/lessons/<slug>.ts`

Copy the structure of `lessons/quotient-rule.ts`:

- `id`: `mcv4u.u<unit>.<slug>`. It is stable forever and used as the progress key.
- `slug`, `title`, `summary` (1–2 sentences), `status: 'ready'`, `goals` (1–4 "I can …").
- `video`:
  - `src` `/media/videos/<id>.mp4`, `srcSd` `/media/videos/<id>-720p.mp4`
  - `poster`, `captions`, `durationSec`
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
- Every solution, hint and feedback line follows **The teacher's method from the video**: his steps, his order, his notation (for example, f and g found first and then plugged in, Leibniz layout where he uses it).
- If a handout uses another method, keep the problem *type* but solve it his way.

**What to leave out:**
- Practise only what this lesson's video teaches. Anything else stays out, and gets listed in your report.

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

## 5. Checks (in `site/`)

- `npx tsc -b`
- `npx oxlint`
- `npx vitest run <your test files>` while working
- `npx vitest run src/engine/skills.contract.test.ts src/content` before you finish

The machine is heavily loaded. Run anything that might take more than about 4 minutes (full vitest, renders, x264 encodes, big SymPy sweeps) with `run_in_background` and read its output file. An agent with no output for 10 minutes is stopped. Use `--testTimeout=180000` if tests time out. Failures in files you didn't touch belong to another agent: note them and move on.

## 6. Never

- Commit, push or deploy. The orchestrator reviews and publishes.
- Touch `deploy/` (except what `web720.py` writes), other lessons' files, the site's components or pages, or `src/engine/assessments.ts`.
- Copy worksheet or test questions verbatim, or publish anything from `docs/curriculum/raw`.
