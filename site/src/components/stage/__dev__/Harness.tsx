/**
 * Dev only: the page the stage harness (stage.tsx) renders. Tall sections blend the ring between
 * the presets as they scroll in; the bar at the top switches the theme, reduced motion and the ring
 * itself; the lesson links in "Array" open their card in the array on focus or hover, and covers
 * open on hover or tap in "Browse".
 */
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { DEFAULT_COURSE_SLUG } from '../../../config'
import { getCourse } from '../../../content'
import { setMotionPreference, useMotionPreference } from '../../../lib/progress/preferences'
import { lessonNumber, paths } from '../../course/courseHelpers'
import { useThemePreference } from '../../layout/theme'
import { STAGE_PRESETS, useFocusLesson, useStagePage, useStageSection, type StageConfig } from '..'

const course = getCourse(DEFAULT_COURSE_SLUG)

const chip = 'rounded-full border border-field px-3 py-1.5 text-sm text-ink hover:bg-surface-2 aria-pressed:bg-ink aria-pressed:text-canvas'

function Section({ name, config, children }: { name: string; config: StageConfig; children?: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useStageSection(ref, config)
  return (
    <section ref={ref} className="min-h-[120vh] border-t border-line px-4 py-24 md:px-24" data-section={name}>
      <p className="text-sm text-muted">Section trigger</p>
      <h2 className="mt-2 text-5xl font-medium text-ink md:text-7xl">{name}</h2>
      {children}
    </section>
  )
}

function Lessons() {
  const focusLesson = useFocusLesson()
  if (!course) return null
  return (
    <ul className="mt-10 grid max-w-xl gap-1">
      {course.units.flatMap((unit) =>
        unit.lessons.map((lesson) => (
          <li key={lesson.id}>
            <Link
              to={paths.lesson(course, unit, lesson)}
              className="flex min-h-11 items-center gap-4 border-b border-line py-2 text-ink"
              onFocus={() => focusLesson(lesson.id)}
              onBlur={() => focusLesson(null)}
              onPointerEnter={() => focusLesson(lesson.id)}
              onPointerLeave={() => focusLesson(null)}
            >
              <span className="w-10 text-muted">{lessonNumber(unit, lesson)}</span>
              {lesson.title}
            </Link>
          </li>
        )),
      )}
    </ul>
  )
}

function Controls({ ring, setRing }: { ring: boolean; setRing: (on: boolean) => void }) {
  const [theme, setTheme] = useThemePreference()
  const motion = useMotionPreference()
  return (
    <div className="fixed right-3 top-3 z-50 flex flex-wrap items-center gap-2 rounded-2xl bg-surface p-2 shadow-pop">
      {(['system', 'light', 'dark'] as const).map((t) => (
        <button key={t} type="button" className={chip} aria-pressed={theme === t} onClick={() => setTheme(t)}>
          {t}
        </button>
      ))}
      <button type="button" className={chip} aria-pressed={motion === 'reduce'} onClick={() => setMotionPreference(motion === 'reduce' ? 'system' : 'reduce')}>
        Reduce motion
      </button>
      <button type="button" className={chip} aria-pressed={ring} onClick={() => setRing(!ring)}>
        Ring
      </button>
    </div>
  )
}

/** The browse section: no text on screen, covers open on hover or tap. */
function BrowseSection() {
  const ref = useRef<HTMLElement>(null)
  useStageSection(ref, STAGE_PRESETS.browse)
  return (
    <section ref={ref} className="min-h-[115vh]" data-section="Browse">
      <h2 className="sr-only">Browse</h2>
    </section>
  )
}

export function Harness() {
  const [ring, setRing] = useState(true)
  useStagePage(ring ? STAGE_PRESETS.hero : null)
  const unit2 = course?.units[1]
  return (
    <>
      <Controls ring={ring} setRing={setRing} />
      <header className="flex min-h-screen flex-col justify-center px-4 md:px-24">
        <p className="text-sm text-muted">Page default: hero</p>
        <h1 className="mt-4 max-w-4xl text-5xl font-medium text-ink md:text-8xl">Learn calculus properly: understand it, then apply it.</h1>
      </header>
      {ring ? (
        <>
          <Section name="Array" config={STAGE_PRESETS.array}>
            <p className="mt-6 max-w-md text-muted">Tab to a lesson or rest the mouse on it: its card opens in the array.</p>
            <Lessons />
          </Section>
          <BrowseSection />
          <Section name="Units (a livelier ring)" config={STAGE_PRESETS.units} />
          <Section name={`Unit: ${unit2?.title ?? 'all'}`} config={{ ...STAGE_PRESETS.unit, set: unit2 ? { unit: unit2.id } : 'all' }} />
          <Section name="Tests and exam (mono)" config={STAGE_PRESETS.mono} />
          <Section name="How Tangent works (helix)" config={STAGE_PRESETS.helix} />
          <Section name="Quote (column)" config={STAGE_PRESETS.column} />
          <Section name="Account strip (plates)" config={STAGE_PRESETS.plates} />
          <Section name="Quiet" config={STAGE_PRESETS.quiet} />
        </>
      ) : null}
      <footer className="bg-white px-4 py-24 text-neutral-600 md:px-24">Footer (white, covers the ring)</footer>
    </>
  )
}
