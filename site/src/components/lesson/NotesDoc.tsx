/**
 * The written lesson (`lesson.notesDoc`) on the lesson page. It follows the
 * video chapter by chapter: each section can jump the video to its chapter,
 * worked examples reveal one step at a time (try it first), inline checks give
 * a reason for every option, and "pause and think" boxes reveal on request.
 *
 * Check answers and ponder notes are remembered on this device only
 * (notesStorage.ts); nothing here touches mastery or attempts.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { NotesBlock, VideoChapter } from '../../content/types'
import { Tex } from '../math/MathText'
import { mathTextToSpeech } from '../math/speech'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { formatClock } from '../ui/format'
import { AlertIcon, CheckIcon, InfoIcon, PlayIcon, SparkleIcon } from '../ui/Icon'
import { CaretText } from './CaretText'
import { caretToSpeech } from './caret'
import { NotesMarkdown } from './NotesMarkdown'
import { PONDER_MAX, saveCheck, savedCheck, savedPonder, savePonder } from './notesStorage'
import { exampleTitle, exampleTitleTail, groupBySection, sectionTime, type CheckBlock, type ExampleBlock, type SectionBlock } from './notesText'
import { usePlaybackSelector, type PlaybackTime } from './playbackTime'
import './notes.css'

export interface NotesDocProps {
  lessonId: string
  doc: readonly NotesBlock[]
  /** the lesson video's chapters (a section's `chapter` indexes this list) */
  chapters?: readonly VideoChapter[]
  /** jump the lesson video to a time and play; omit to hide every "Watch" button */
  onSeek?: (t: number) => void
  /** playback position, to mark the section being played */
  time?: PlaybackTime | null
  /** heading level of the section titles (default 3, under a "Lesson notes" h2) */
  level?: 2 | 3
}

/** Index (into `chapters` as authored) of the chapter playing at `sec`, or -1. */
function chapterAt(chapters: readonly VideoChapter[], sec: number): number {
  if (sec < 0) return -1
  let best = -1
  let bestT = -Infinity
  chapters.forEach((c, i) => {
    if (c.t <= sec + 0.25 && c.t > bestT) {
      best = i
      bestT = c.t
    }
  })
  return best
}

export function NotesDoc({ lessonId, doc, chapters = [], onSeek, time, level = 3 }: NotesDocProps) {
  const groups = useMemo(() => groupBySection(doc), [doc])
  return (
    <div className="tg-notes space-y-12">
      {groups.map((g, i) =>
        g.section ? (
          <NotesSection key={g.section.id} section={g.section} chapters={chapters} onSeek={onSeek} time={time} level={level}>
            {g.blocks.map((b) => (
              <Block key={b.id} block={b} section={g.section} lessonId={lessonId} onSeek={onSeek} />
            ))}
          </NotesSection>
        ) : (
          <div key={`intro-${i}`} className="space-y-5">
            {g.blocks.map((b) => (
              <Block key={b.id} block={b} section={null} lessonId={lessonId} onSeek={onSeek} />
            ))}
          </div>
        ),
      )}
    </div>
  )
}

function NotesSection({
  section,
  chapters,
  onSeek,
  time,
  level,
  children,
}: {
  section: SectionBlock
  chapters: readonly VideoChapter[]
  onSeek?: (t: number) => void
  time?: PlaybackTime | null
  level: 2 | 3
  children: ReactNode
}) {
  const headingId = useId()
  const t = sectionTime(section, chapters)
  const chapter = section.chapter
  const isPlaying = useCallback((sec: number) => chapter !== undefined && chapterAt(chapters, sec) === chapter, [chapter, chapters])
  const playing = usePlaybackSelector(time, isPlaying)
  const Heading = level === 2 ? 'h2' : 'h3'
  return (
    <section aria-labelledby={headingId} id={`notes-${section.id}`} className="scroll-mt-[calc(var(--app-header-h)+1rem)]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line pb-3">
        <Heading id={headingId} className="min-w-0 text-[1.375rem] font-medium leading-snug text-ink sm:text-[1.75rem] sm:leading-tight">
          <CaretText text={section.title} />
        </Heading>
        {t !== null && onSeek ? <WatchButton t={t} onSeek={onSeek} label="Watch this part" playing={playing} /> : null}
      </div>
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  )
}

/**
 * "▶ Watch this part 2:26": jumps the lesson video there and plays. An outline pill (its border at
 * 3:1 on the page and the panels); while the video plays this part it says so ("Video is here") and
 * takes the selected tint.
 */
function WatchButton({ t, onSeek, label, playing = false }: { t: number; onSeek: (t: number) => void; label: string; playing?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onSeek(t)}
      className={cx(
        'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border py-1 pl-1.5 pr-3.5 text-sm font-medium text-ink transition-colors',
        playing ? 'border-ink bg-brand-50' : 'border-field hover:border-ink hover:bg-brand-50',
      )}
    >
      <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-brand-600 text-on-brand">
        <PlayIcon size={12} className="ml-0.5" />
      </span>
      {playing ? 'Video is here' : label}
      <span className="font-mono text-xs font-medium tabular-nums text-muted">
        <span className="sr-only">, from </span>
        {formatClock(t)}
      </span>
    </button>
  )
}

function Block({ block, section, lessonId, onSeek }: { block: NotesBlock; section: SectionBlock | null; lessonId: string; onSeek?: (t: number) => void }) {
  switch (block.kind) {
    case 'section':
      return null
    case 'text':
      return <NotesMarkdown source={block.md} className="prose-notes text-body text-ink" />
    case 'rule':
      return <RuleBox title={block.title} md={block.md} />
    case 'remember':
      return <RememberBox md={block.md} />
    case 'example':
      return <Example block={block} section={section} onSeek={onSeek} />
    case 'check':
      return <Check block={block} lessonId={lessonId} />
    case 'ponder':
      return <Ponder lessonId={lessonId} id={block.id} prompt={block.prompt} reveal={block.reveal} />
  }
}

/** The small coloured label over a box, for the fixed words ("Remember", "Worked example") in small capitals. */
const eyebrow = 'text-sm font-medium uppercase tracking-[0.1em]'

/**
 * A rule's own title in the eyebrow's place: the same small coloured label, in sentence case, since it
 * holds maths that capitals would change (e is not E, f(x + h) is not F(X + H)).
 */
const titleEyebrow = 'text-sm font-medium tracking-[0.04em]'

/**
 * The notes' buttons keep the small size's look but are 44 px tall for a mouse too, not only on a
 * touch screen (the size's own h-9 gives way to the larger minimum height).
 */
const TARGET = 'min-h-11'

function RuleBox({ title, md }: { title: string; md: string }) {
  return (
    // a flat panel with a form-field border (3:1 on the page), so a rule stands apart from the other boxes
    <div role="note" aria-label={caretToSpeech(title)} className="rounded-card border border-field bg-surface px-4 py-4 sm:px-5">
      <p className={cx(titleEyebrow, 'text-brand-ink')}>
        <CaretText text={title} />
      </p>
      <NotesMarkdown source={md} className="mt-2 text-body leading-relaxed text-ink" />
    </div>
  )
}

function RememberBox({ md }: { md: string }) {
  return (
    <div role="note" aria-label="Remember" className="flex gap-3 rounded-card border border-line bg-accent-soft px-4 py-3.5 sm:px-5">
      <SparkleIcon size={18} className="mt-0.5 text-accent-ink" />
      <div className="min-w-0 flex-1">
        <p className={cx(eyebrow, 'text-accent-ink')}>Remember</p>
        <NotesMarkdown source={md} className="mt-1 text-body leading-relaxed text-ink" />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Worked example: try first, then reveal the steps one at a time
// ---------------------------------------------------------------------------

type FocusTarget = { kind: 'step'; index: number } | { kind: 'answer' } | { kind: 'start' } | null

function Example({ block, section, onSeek }: { block: ExampleBlock; section: SectionBlock | null; onSeek?: (t: number) => void }) {
  const title = exampleTitle(block, section)
  const total = block.steps.length
  const [shown, setShown] = useState(0)
  const [answerShown, setAnswerShown] = useState(false)
  const [fresh, setFresh] = useState(-1)
  /** where focus goes once the reveal (or hide) has rendered */
  const pendingFocus = useRef<FocusTarget>(null)
  const stepRefs = useRef<(HTMLLIElement | null)[]>([])
  const answerRef = useRef<HTMLDivElement>(null)
  const startRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const labelId = useId()
  // steps whose maths is too wide for the two-column layout get the full width (reason underneath)
  const [wide, setWide] = useState<ReadonlySet<number>>(() => new Set())

  useLayoutEffect(() => {
    const ol = listRef.current
    if (!ol || typeof ResizeObserver === 'undefined') return
    const check = () => {
      if (!window.matchMedia('(min-width: 640px)').matches) return
      const next = new Set(wide)
      const items = ol.querySelectorAll<HTMLElement>(':scope > li')
      for (let i = 0; i < items.length; i++) {
        // KaTeX's own .katex-display box is the one that scrolls
        const box = items[i].querySelector<HTMLElement>('.katex-display') ?? items[i].querySelector<HTMLElement>('.tg-tex-display')
        if (!next.has(i) && box && box.scrollWidth > box.clientWidth + 1) next.add(i)
      }
      if (next.size !== wide.size) setWide(next)
    }
    check()
    const ro = new ResizeObserver(check)
    ro.observe(ol)
    return () => ro.disconnect()
  }, [shown, wide])

  // move focus to what was just revealed (or back to the start button), after it renders
  useEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    pendingFocus.current = null
    if (target.kind === 'step') stepRefs.current[target.index]?.focus()
    else if (target.kind === 'answer') answerRef.current?.focus()
    else startRef.current?.focus()
  }, [shown, answerShown])

  const reveal = (count: number) => {
    const next = Math.min(total, count)
    setFresh(shown)
    pendingFocus.current = { kind: 'step', index: shown }
    setShown(next)
    if (next === total) setAnswerShown(true)
  }
  const justAnswer = () => {
    pendingFocus.current = { kind: 'answer' }
    setAnswerShown(true)
  }
  const hide = () => {
    pendingFocus.current = { kind: 'start' }
    setShown(0)
    setAnswerShown(false)
    setFresh(-1)
  }

  const hasT = typeof block.t === 'number' && Number.isFinite(block.t)
  return (
    <div role="group" aria-labelledby={labelId} className="overflow-hidden rounded-card border border-line bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pt-4 sm:px-5 sm:pt-5">
        <div className="min-w-0">
          {/* the group's name: "Worked example 2: y = 5" read out as one phrase, never "Worked example: Example 2",
              and just "Worked example" with no title; in its own case, since the eyebrow's capitals reach a
              name taken from the text (x would become X, and the plain words WORKED EXAMPLE) */}
          <p id={labelId} className={cx(eyebrow, 'text-accent-ink')}>
            <span aria-hidden="true">Worked example</span>
            <span className="sr-only normal-case">{`Worked example${caretToSpeech(exampleTitleTail(title))}`}</span>
          </p>
          {title ? (
            <p className="mt-1 text-[1.125rem] font-medium leading-snug text-ink">
              <CaretText text={title} />
            </p>
          ) : null}
        </div>
        {hasT && onSeek ? <WatchButton t={block.t as number} onSeek={onSeek} label="Watch it" /> : null}
      </div>
      <NotesMarkdown source={block.prompt} className="px-4 pt-2 text-body font-medium leading-relaxed text-ink sm:px-5" />

      {shown > 0 ? (
        <ol ref={listRef} className="tg-steps mx-4 mt-4 border-t border-line sm:mx-5" aria-label="Steps">
          {block.steps.slice(0, shown).map((s, i) => (
            <li
              key={i}
              ref={(el) => {
                stepRefs.current[i] = el
              }}
              tabIndex={-1}
              className={cx(
                // focus lands here when a step is revealed. No outline-none: with it, Tailwind's
                // focus-visible:outline-2 draws in the "none" style that outline-none sets, so nothing shows
                'tg-step rounded-sm py-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500',
                i >= fresh && fresh >= 0 && 'tg-step-new',
                wide.has(i) && 'tg-step-wide',
              )}
            >
              <span className="sr-only">
                Step {i + 1} of {total}:{' '}
              </span>
              <Tex latex={s.math} display className="tg-tex-left text-ink" />
              <NotesMarkdown source={s.why} className="text-sm leading-relaxed text-muted sm:text-[0.95rem]" />
            </li>
          ))}
        </ol>
      ) : null}

      {answerShown ? (
        <div
          ref={answerRef}
          tabIndex={-1}
          className="mx-4 mt-4 rounded-xl border border-success-mark/50 bg-success-soft px-4 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:mx-5"
        >
          <p className={cx(eyebrow, 'flex items-center gap-1.5 text-success')}>
            <CheckIcon size={14} />
            Answer
          </p>
          <Tex latex={block.answer} display className="tg-tex-left text-ink" />
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/60 px-4 py-3 sm:px-5">
        {shown < total ? (
          <>
            <Button ref={startRef} size="sm" className={TARGET} onClick={() => reveal(shown + 1)}>
              {shown === 0 ? 'Show first step' : 'Show next step'}
            </Button>
            <Button size="sm" variant="ghost" className={TARGET} onClick={() => reveal(total)}>
              Show all
            </Button>
            {shown === 0 && !answerShown ? (
              <Button size="sm" variant="ghost" className={TARGET} onClick={justAnswer}>
                Just the answer
              </Button>
            ) : null}
          </>
        ) : null}
        {shown > 0 || answerShown ? (
          <Button size="sm" variant="ghost" className={TARGET} onClick={hide}>
            Hide the solution
          </Button>
        ) : null}
        <span className="ml-auto text-sm tabular-nums text-muted" aria-live="polite">
          {shown > 0 ? `Step ${shown} of ${total}` : `${total} ${total === 1 ? 'step' : 'steps'} · try it first`}
        </span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Inline check: not scored, a reason for every option
// ---------------------------------------------------------------------------

function Check({ block, lessonId }: { block: CheckBlock; lessonId: string }) {
  const valid = (id: string | null) => (id && block.choices.some((c) => c.id === id) ? id : null)
  const [initial] = useState(() => valid(savedCheck(lessonId, block.id)))
  const [picked, setPicked] = useState<string | null>(initial)
  const [checked, setChecked] = useState<string | null>(initial)
  const name = useId()
  const promptId = useId()
  const groupRef = useRef<HTMLDivElement>(null)
  const chosen = block.choices.find((c) => c.id === checked)

  const onPick = (id: string) => {
    setPicked(id)
    // a new pick after checking hides the old reason until Check is pressed again
    if (checked && checked !== id) setChecked(null)
  }
  const onCheck = () => {
    if (!picked) return
    setChecked(picked)
    saveCheck(lessonId, block.id, picked)
  }
  const tryAnother = () => {
    setChecked(null)
    saveCheck(lessonId, block.id, null)
    const radio = groupRef.current?.querySelector<HTMLInputElement>('input:checked') ?? groupRef.current?.querySelector<HTMLInputElement>('input')
    radio?.focus()
  }

  return (
    <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <p className={cx(eyebrow, 'flex items-center gap-1.5 text-brand-ink')}>
        <CheckIcon size={14} />
        Quick check
      </p>
      <div id={promptId} className="mt-2 text-[1.125rem] font-medium leading-relaxed text-ink">
        <NotesMarkdown source={block.prompt} />
      </div>
      <div ref={groupRef} role="radiogroup" aria-labelledby={promptId} className="mt-3 space-y-2">
        {block.choices.map((c, i) => {
          const isPicked = picked === c.id
          const result = checked === c.id ? (c.correct ? 'right' : 'wrong') : null
          return (
            // the whole row is the radio's target: the native radio (arrow keys, name, checked state) lies
            // over it, see-through, and the dot drawn under it shows the state in the checked-radio colours
            // (brand-600, brand-400 in dark mode: formControls.test.ts), as a ring and an SVG dot that
            // still show with forced colours
            <label
              key={c.id}
              className={cx(
                'relative flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500',
                // answer choices take the form-field border (3:1 on the panel, index.css); a checked choice
                // also gets an icon, so right and not quite never rest on the tint alone
                result === 'right'
                  ? 'border-success-mark bg-success-soft'
                  : result === 'wrong'
                    ? 'border-warning-mark bg-warning-soft'
                    : isPicked
                      ? 'border-brand-500 bg-brand-50'
                      : 'border-field hover:border-brand-500 hover:bg-surface-2',
              )}
            >
              <input
                type="radio"
                name={name}
                checked={isPicked}
                onChange={() => onPick(c.id)}
                // KaTeX inside a label doesn't give every browser a readable name, so spell it out
                aria-label={`${String.fromCharCode(65 + i)}: ${mathTextToSpeech(c.label)}${result === 'right' ? ' (right)' : result === 'wrong' ? ' (not quite)' : ''}`}
                className="absolute inset-0 size-full cursor-pointer rounded-xl opacity-0"
              />
              <span
                aria-hidden="true"
                className={cx(
                  'mt-[0.3rem] grid size-4 shrink-0 place-items-center rounded-full border-2',
                  isPicked ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400' : 'border-field',
                )}
              >
                {isPicked ? (
                  <svg viewBox="0 0 8 8" className="size-2">
                    <circle cx="4" cy="4" r="4" fill="currentColor" />
                  </svg>
                ) : null}
              </span>
              <NotesMarkdown block={false} source={c.label} className="min-w-0 flex-1 leading-relaxed text-ink" />
              {result === 'right' ? <CheckIcon size={18} className="mt-0.5 text-success" title="Right" /> : null}
              {result === 'wrong' ? <AlertIcon size={18} className="mt-0.5 text-warning" title="Not quite" /> : null}
            </label>
          )
        })}
      </div>
      <div aria-live="polite">
        {chosen ? (
          <div className={cx('mt-3 flex gap-2.5 rounded-xl px-3.5 py-3 text-body', chosen.correct ? 'bg-success-soft' : 'bg-warning-soft')}>
            {chosen.correct ? <CheckIcon size={18} className="mt-0.5 text-success" /> : <AlertIcon size={18} className="mt-0.5 text-warning" />}
            <NotesMarkdown source={chosen.why} className="min-w-0 flex-1 leading-relaxed text-ink" />
          </div>
        ) : null}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {checked ? (
          <Button size="sm" variant="secondary" className={TARGET} onClick={tryAnother}>
            Try another option
          </Button>
        ) : (
          <Button size="sm" className={TARGET} onClick={onCheck} disabled={!picked}>
            Check
          </Button>
        )}
        <span className="text-sm text-muted">Not marked. Your answer stays on this device.</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Pause and think: a prompt, an optional scratch note, and a reveal
// ---------------------------------------------------------------------------

function Ponder({ lessonId, id, prompt, reveal }: { lessonId: string; id: string; prompt: string; reveal: string }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(() => savedPonder(lessonId, id))
  const saved = useRef(text)
  const revealId = useId()
  const inputId = useId()

  useEffect(() => {
    if (text === saved.current) return
    const h = window.setTimeout(() => {
      savePonder(lessonId, id, text)
      saved.current = text
    }, 400)
    return () => window.clearTimeout(h)
  }, [text, lessonId, id])

  return (
    <div className="rounded-card border border-dashed border-line-strong bg-surface-2/60 p-4 sm:p-5">
      <p className={cx(eyebrow, 'flex items-center gap-1.5 text-accent-ink')}>
        <InfoIcon size={14} />
        Pause and think
      </p>
      <NotesMarkdown source={prompt} className="mt-2 text-[1.125rem] leading-relaxed text-ink" />
      <label htmlFor={inputId} className="sr-only">
        Your thinking (stays on this device)
      </label>
      <textarea
        id={inputId}
        rows={2}
        value={text}
        maxLength={PONDER_MAX}
        onChange={(e) => setText(e.target.value)}
        placeholder="Think it through first. Notes here stay on this device."
        className="mt-3 block w-full resize-y rounded-xl border border-field bg-surface px-3.5 py-2.5 text-base leading-relaxed text-ink placeholder:text-faint focus:border-brand-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500"
      />
      <Button size="sm" variant="secondary" className={cx(TARGET, 'mt-3')} aria-expanded={open} aria-controls={revealId} onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide' : 'Reveal'}
      </Button>
      <div id={revealId} hidden={!open} className="mt-3 rounded-xl border border-line bg-surface px-3.5 py-3">
        {open ? <NotesMarkdown source={reveal} className="text-body leading-relaxed text-ink" /> : null}
      </div>
    </div>
  )
}
