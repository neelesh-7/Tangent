# Replacing a live lesson's video

The admin dashboard can replace the video of a lesson that is already live: a hand-built one in `lessons/`, or one published from the dashboard into `lessons/generated/`. The lesson file is never rewritten. The new video goes into an override file (`lessons/video-overrides/<slug>.ts`) that `course.ts` applies on top of the lesson with `applyVideoOverrides()`, so the practice, notes, goals and skills files stay as they are. Everything on the site that points into the video moves to the new one: chapters, callouts, the notes' "Watch it" links and the Rewatch links under practice answers. Section 7 of `LESSON_BUILD.md` is the path for a new lesson; this is the path for a lesson that has one.

### Words and names

- **Three timelines.** *Base* is the lesson file's own video, *live* is what the site plays now (the base video, or the current override's), *new* is the upload.
- **The media id** is `<slug>-<first 8 characters of the job id>`, made by the server. Every new file is named by it, so nothing is ever overwritten and the old video stays for a rollback:
  - `videos/<mediaId>-720p.mp4` on the media host (`https://media.stayonthetangent.ca/videos/...`);
  - `site/media/posters/<mediaId>.jpg` and `site/media/captions/<mediaId>.vtt` (not when the job keeps the current ones);
  - `media/edl/<mediaId>.json` and `media/edl/<mediaId>.render.json`.
- **Moments** are the places on the site that point into the video: chapter starts, callouts, notes examples and Rewatch links (at most 600). The skills files and the notes keep their times in base seconds; the site maps them to the new video where it shows them (`mapVideoTime` in `src/content/videoOverride.ts`), through the admin's exact new time for each moment or, for a time with none, through the chapter starts.

**What stays:** the lesson file (title, summary, notes text, practice, goals), the skills files and their times, the old video file.
**What changes:** the video, its captions and poster (unless kept), its chapters and callouts, and the time of every moment.
**Limits:** one file per replacement (splice takes together before uploading). "Make new captions" means Whisper's captions, not hand-fixed ones. Since Dec 2026 render.py ends each cue by the next one's start and the last by the video's length, so they never overlap, but read them for numbers Whisper split ("1 ,800"): the full suite's `captionFiles.test.ts` reads every caption file, a replacement's included, and the replaced lesson's old file may stay in the folder. Printed worksheets and shared `?t=` links keep the old times. A clock time written inside notes or practice text ("at 10:49") needs a code edit; one in a callout can be fixed in the review.

### What the admin does (https://stayonthetangent.ca/admin, "Admin dashboard" in the account menu, then "Replace a video")

1. **Pick the lesson.** The page lists every ready lesson by unit, from the course bundled into the dashboard ("Course as of commit <sha>"). The dashboard is part of the site's build, so the worker's site publish on approval updates it. Replace is off while a job for that lesson is still active, and when a replacement newer than the bundle is live: reload the page (the tab was opened before that publish); if it still shows, publish the site.
2. **Choose** (none has a default):
   - the file: "Finished video, used as is" (already edited; most videos are) or "Raw recording, cut automatically" (the first-draft autocut of `LESSON_BUILD.md` section 7);
   - the captions: "Make new captions", or "Keep the current captions" (keeps hand-fixed captions; only for a video within 1 s of the current one's length);
   - the poster: keep the current one, or take a new frame.
3. **Upload** as for a new lesson (32 MiB chunks, resumable). The server refuses with "stale base" when the dashboard's course is older than the replacement that is live now.
4. **Review** once the job is "ready for review": the new preview next to the live video, and a row for each moment with its old time, the worker's proposal and how sure it is. Confirm or fix each time, or mark it "Not in the new video" (its link then hides). "Needs a look" shows the rows still waiting for the admin: no time yet and no high-confidence proposal, or a time that doesn't read as one (a row stays in the list while it is being typed in). "Accept all high" takes the high-confidence proposals, and "Same timing" appears when every proposal is the old time. When the notes follow the chapters, the chapter count and titles are locked and only their times change. Callouts can be edited: correction, key step or title, up to two paragraphs and 300 characters, one at a time on screen. A correction may stay on screen up to 30 s (while the slip is still on the board), a key step or title up to 14 s. "Use this frame as the poster" picks the poster frame (when the job makes a new poster). Save. The summary line counts rows ("N rows need you."): a notes example and a Rewatch link at the same time share a row, so it can be lower than the worker's log ("N of M moment(s) need a look"); "Matched N% of the old video's words." is retime.json's coverage. The count, "Needs a look", "Accept all high" and "Same timing" show only while the times can change and the new video is there. Before the worker has processed the upload (uploading, queued or processing) there is no new video: the line reads "N rows to set once the new video arrives.", there is no "Use preview time" and no button to play the new video, every row not set yet reads "Not set", and the notice says to set the new times once the proposals and the new video arrive. On a locked job (rejected, cancelled, rolled back or past review) the rows not set also read "Not set", never "Needs you" or "Suggested". The notes and Rewatch section is headed "Examples in the notes and Rewatch links".
5. **Approve.** The server refuses ("retime incomplete") until every notes and Rewatch moment has a new time or is marked gone, locked chapters keep their count and titles, and every time fits the videos (below). The dashboard's Approve also waits until each notes example sits inside its own chapter of the new video (when the notes follow the chapters), chapters start at least 0.1 s apart, and every callout keeps the rules above: the checks `videoOverrides.test.ts` runs before every publish, so a job that passes isn't refused after its render. **Reject** works as for a new lesson, except for a replacement that failed after its commit reached GitHub (see "A replacement that fails after its push").

### What the server does

- `POST /api/admin/uploads` with `replaces: {lessonId, mode: final|raw, captions: new|keep, poster: new|keep, base}` (`src/admin/replaceTypes.ts`, `ReplaceStart`). The usual fields stay the lesson's: `unitId` is the unit it sits in (the power rule sits in Unit 1 with a `u2` id), `slug`, `title` and `summary` its current ones. `base` is the lesson as the dashboard saw it: the lesson file's `durationSec` and `srcSd`, what plays now (`live`), the chapters, whether they are locked, and the moments. It answers:
  - 400 `invalid_replaces`: malformed, a base over 128 KB, or more than 600 moments (the route reads bodies up to 160 KB);
  - 409 `job_exists`: a job for this slug is still active (one job per lesson, new lesson or replacement);
  - 409 `stale_base`: `base.overrideJobId` is not the lesson's latest replacement that went live (null when it plays its own video). A replacement went live when it is published, or when it failed after its commit was pushed to GitHub main (`replacementWentLive` in `server/db.ts`: failed at `publish-site`, or after the worker posted the commit with the `pushed` step). A dry-run publish never counts. The newest by creation wins: replacements of one lesson go one at a time, each from the one live before it.
  - The job's `lessonId` is the replaced lesson's id; the request goes into the `job_replacements` table with the media id.
- `PUT /api/admin/jobs/:id/extras`: for a replacement, also `moments` (`[[base s, new s or null]]`, sorted, unique, at most 600), `posterT` (new-video seconds or null) and `title` callouts. Callout text may have two paragraphs for any job; a new lesson's callouts stay correction and key step.
- `GET /api/admin/jobs/:id/retime`: the worker's `retime.json`.
- `POST /api/admin/jobs/:id/approve`: 409 `retime_incomplete` as in step 5 above (a moment's key within 0.05 s counts). The times must also pass `make_video_override.py`'s checks, so a job it would refuse at publish is caught while it can still be fixed: every moment key within the lesson file's video, and, against the new video's length from the worker's processing result (`durationSec`, rounded to 0.1 s), every new moment time, chapter start and callout start at most 1 s past its end, and `posterT` (when the job makes a new poster) not past its end.
- `POST /api/admin/jobs/:id/reject`: 409 `already_live` for a replacement that failed after its push (it is on GitHub main whatever the dashboard says).
- The job JSON carries `replaces` (with `mediaId`; null for a new lesson), and a replacement's `extras` carry `moments` and `posterT`. `GET /api/admin/jobs/:id` and the worker's claim have `replaces.base`; the jobs list (`GET /api/admin/jobs`, polled every 10 s) leaves it out, since it can be 128 KB a job.
- `POST /api/worker/jobs/:id/publish-video` copies the preview to `MEDIA_DIR/videos/<mediaId>-720p.mp4`, a name no other job has.

### What the worker does (on the laptop)

Settings, heartbeats and resuming are as in `LESSON_BUILD.md` section 7. Every output is named by the media id (`media/work/jobs/<jobId>/edl/<mediaId>.json`, `render/<mediaId>.*`, `web/<mediaId>-720p.mp4`).

**Processing a replacement:**
1. Check, before any download, with `make_video_override.py`'s rules (below): the lesson file and the live override must still be what the replacement started from.
2. Download, `ffprobe`, `prep.py` and `transcribe.py` as for a new lesson. A finished video with "keep the current captions" more than 1.5 s off the current length fails here, before the render.
3. **Finished video:** the EDL is the whole upload as one segment (`note: "used as uploaded"`, the poster frame at 20 s or a third of the way in if sooner); there is no autocut and nothing to snap. **Raw recording:** `autocut.py <clip> --id <mediaId>` and the snap, as for a new lesson.
4. `verify_cuts.py`, `render.py`, `verify_cuts.py --rendered` and the 720p copy, unchanged.
5. `retime.py` compares what the current video says with what the new one says and proposes a new time for every moment (below). With "keep the current captions", a new video more than 1 s longer or shorter than the current one fails the job.
6. `check_answers.py` only when the job has board examples. Then it uploads `preview.mp4`, `poster.jpg`, `captions.vtt`, `report.json` (with `retime`: coverage, same timing, moments, how many need a look), `render.json` and `retime.json`.

```
python media/pipeline/retime.py --old <live.vtt> --new <new.vtt> --moments <moments.json> --out <retime.json>
    [--old-render <live.render.json>] [--new-render <new.render.json> | --new-transcript <transcript.json>] [--work <dir>]
```

`retime.py` (standard library only) gives every word of both videos its own time from the Whisper transcripts. The new video's words are the upload's transcript (`media/work/<clip>/transcript.json`) through the job's render map (a finished video's map is one segment from 0, so its times are the upload's own). The current video's are its clips' transcripts through its render map: `media/edl/<id>.render.json`, where `<id>` is the file name of the video that plays now (the lesson's own video, or the media id of a replacement that plays now; for a replacement not yet in the repo, its job folder's copy). A word moves onto a video the way `render.py` places it in the captions, but from where its segment really starts. The render map gives each segment its cut's length, while the video is whole frames at 30 fps: each segment runs up to a frame longer, so the map ends 0.07 to 0.36 s before the video does. `retime.py` counts each segment's frames the way `render.py`'s ffmpeg makes them (with the clip's length from `media/work/<clip>/probe.json` when a segment runs to the clip's end), and adds the 0.025 s the denoiser delays all the sound by. On the 14 lessons every segment then starts within one frame of the real video. A side whose render map or a clip's transcript is missing, or whose map is more than 1 s off that video's length, falls back to its captions (`site/<base.live.captions>`, or the render's): each cue's first word keeps the cue's start and the others are spread over the cue, and the run says so. Captions alone were up to 0.8 s off on a real video. With word times, the quotient rule's video with 2.0 s cut from its start comes out exact for every moment, the shifts before rounding within 0.015 s of 2.0 s (`media/pipeline/tests/fixtures/retime/`). The two word lists are aligned with `difflib.SequenceMatcher`, `[bracketed]` caption text dropped. For each moment it takes the matched words in the 4 s after it and proposes the moment plus their median shift (a word with its own time on both sides counts 8 times as much as one spread over a cue): 6 or more whose shifts agree within 0.3 s give a **high** proposal; otherwise it looks from 4 s before to 8 s after and the proposal is **low**; no match at all is **none** (no proposal: the moment is probably gone). A phrase said twice in the new video goes to the place nearest the shift of the words around it. `retime.json` (`RetimeJson`): `liveDurationSec`, `newDurationSec`, `coverage` (share of the current video's words found again), `sameTiming`, and per moment `key`, `live`, `proposed`, `confidence`, `matched`, `oldText`, `newText`.

**Publishing an approved replacement** (dry run by default, live with `WORKER_PUBLISH=live`, the same rules as a new lesson):
1. Refuse on any change to a file the job writes, or anything uncommitted in `lessons/generated/` or `lessons/video-overrides/` (each `index.ts` imports every file in its folder).
2. The poster, when the job makes a new poster: with a frame the admin picked (`posterT`), `ffmpeg` takes the frame at `posterT` from the 1080p render, as `render.py` takes its own, falling back to the 720p file when the render is gone. The time is kept at least 0.1 s before the render's end (ffmpeg finds no frame at the very end). Without a `posterT`, it is `render.py`'s poster.
3. `make_video_override.py` writes the override (below); then `npx tsc -b`, `npx oxlint` and the content tests in `site/`.
4. **Dry run:** the throwaway branch `dry-run/<jobId>`, with `video-overrides/index.ts` rebuilt there from master's overrides plus this one, and `publish-committed.sh --dry-run`. Its Staged line ends with "skipped 1 replaced video(s)". The main tree is put back.
5. **Live:** publish-video (the server's URL must be the override's video, and the media host must serve it), the commit "Replace the video of <lessonId> (admin job <id>)" with exactly the files `make_video_override.py` wrote, the push (the `pushed` step posts the commit as the job's result, so the server knows it is on GitHub main) and `publish-committed.sh <sha>`.

### What make_video_override.py writes

`python media/pipeline/make_video_override.py --job <job.json> --edl <edl.json> [--poster <jpg>] [--captions <vtt>] [--summary <out.json>]` (`--poster` and `--captions` only when the job makes new ones; `--check --job` only lists the problems; `--reindex` only rewrites the index):
- `site/src/content/mcv4u/lessons/video-overrides/<slug>.ts`: a `VideoOverride` with a "generated from admin job <id>, do not edit" header and a JSON line `// tangent-video-override {"jobId", "createdAt", "lessonId", "mediaId", "overrideJobId", "replacesSrcSd"}` that `deploy-pages.mjs` reads. In it:
  - `base`: the lesson file's `durationSec` and `srcSd`, and the override it replaced;
  - `video`: `src` and `srcSd` on the media host, the new or the kept poster and captions, `durationSec` from the render map, the admin's chapters and callouts;
  - `anchors`: base to new seconds, `[0, 0]`, then each chapter start when the notes follow the chapters (or the chapter titles are unchanged), then `[base length, new length]`;
  - `moments`: the admin's exact `[base, new or null]` pairs.
- `site/src/content/mcv4u/lessons/video-overrides/index.ts`, regenerated: `videoOverrides`, oldest job first.
- the poster, captions, EDL and render map under the media id (above).

It refuses (exit 1, nothing written) a lesson that is neither hand-built nor generated, a slug that is not the lesson's, a lesson file whose `durationSec` or `srcSd` changed since the replacement started, an override in the repo that is not the one the replacement started from, a file with the media id's name that already exists with other bytes, a render map for another video, moments that are not sorted or fall outside a video, and new chapters whose count or titles differ when they are locked. A second replacement rewrites the lesson's override file; the first one's media files stay.

`deploy-pages.mjs` stops publishing the lesson file's own 720p copy to GitHub Pages once an override replaces it (`replacesSrcSd`), and says how many it skipped. The file stays in `deploy/web-videos/`.

### A replacement that fails after its push

The push puts the override on GitHub main, so the next site publish ships it whatever happens to the job. When `publish-committed.sh` then keeps failing, the worker gives up at `publish-site` and the job shows "failed", with a message that names the commit. The server still counts that replacement as the live one (above): the next replacement of the lesson starts from it, and Reject answers "already live".

1. Publish the site by hand, as the message says: `bash site/scripts/publish-committed.sh <sha>` (main tree on master, master the same commit as GitHub main). The job stays "failed" in the dashboard; nothing else needs fixing.
2. Reload any open dashboard tab: the site publish in step 1 already put the new override in its bundled course.
3. To undo it instead, roll it back as below; its job is then rejected like a published one.

### Rolling back

Nothing is deleted when a video is replaced, so going back is a revert of the replacement's commit. Only the newest replacement of a lesson can be reverted: each one rewrites the same `lessons/video-overrides/<slug>.ts`, so reverting an older one conflicts. To go back two, revert and roll back each in turn, newest first.

1. Find it: `git log --oneline --grep "Replace the video of mcv4u.u2.quotient-rule"`.
2. With the main tree on master and master the same commit as GitHub main: `git revert <sha>`, push it (`git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin master:main`) and run `bash site/scripts/publish-committed.sh <the revert's sha>`. The lesson then plays what it played before: the previous replacement's file (still on the media host) or the lesson file's own 720p copy (still in `deploy/web-videos/`, published again once nothing replaces it).
3. Tell the server, on the API host: `cd /opt/tangent/current/site && sudo -u tangent DB_PATH=/var/lib/tangent/tangent.db node_modules/.bin/tsx scripts/replacement-rollback.ts <jobId>`. The job goes from published (or failed after its push) to rejected ("rolled back"), so the next replacement of that lesson starts from the video that plays again. Without it, uploads for that lesson answer "stale base".
4. Reload any open dashboard tab: the site publish in step 2 already made its bundled course the reverted one.

The old video also stays in the public GitHub Pages history (`deploy-pages.mjs` pushes the site's whole history). If a video is replaced because of what is in it, only a one-off history reset of the Pages repo removes it.
