import { useRef } from 'react'
import type { Course } from '../../content/types'
import { useReveal, useStaggerIn } from '../../lib/motion'
import type { NextStep } from '../../lib/nextStep'
import type { ProgressState } from '../../lib/progress/types'
import { paths } from '../course/courseHelpers'
import { UpNextCard } from '../course/UpNextCard'
import { WeeklyStreakChip } from '../progress/WeeklyStreak'
import { Button } from '../ui/Button'
import { ArrowRightIcon } from '../ui/Icon'
import { ReviewDuePill } from './ReviewDuePill'

/**
 * The first screen, about one viewport tall, over the 3D ring of lesson covers (the page sets the
 * ring's hero pose). The headline rises in line by line; the rest follows in turn. The buttons
 * depend on the visitor: with an Up next step, its card and "All units"; returning with nothing
 * next, "All units" and "My progress"; new, "Start learning" (the first unit).
 */
export function HomeHero({ course, progress, returning, step }: { course: Course; progress: ProgressState; returning: boolean; step: NextStep | null }) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const restRef = useRef<HTMLDivElement>(null)
  useReveal(titleRef)
  useStaggerIn(restRef)

  return (
    <section aria-labelledby="home-title" className="flex min-h-[calc(100svh-var(--app-header-h))] flex-col justify-center tg-home-pad py-[calc(2.5rem+3vw)]">
      <h1 ref={titleRef} id="home-title" className="max-w-[15em] text-large text-ink">
        Learn calculus properly: <span className="marker">understand it, then apply it.</span>
      </h1>

      <div className="mt-[calc(1.5rem+1.5vw)] md:grid md:grid-cols-[var(--left-col)_minmax(0,1fr)] md:gap-x-col-gap">
        <div ref={restRef} className="min-w-0 max-w-[40rem] md:col-start-2">
          <p className="text-body text-ink">
            <strong className="font-medium">Free, with no sign-up.</strong> Short video lessons, practice that shows you{' '}
            <em>why</em> an answer is wrong, then timed unit tests and a practice exam, all in the order your school
            teaches them.
          </p>

          {/* progress widgets: spaced-review reminder (a white pill, only when something is due) and the
              quiet weekly streak (only once a week has been earned; can be hidden in Settings). Empty → no gap. */}
          <div data-stage-ignore="" className="mt-6 flex w-fit max-w-full flex-wrap items-center gap-3 empty:hidden">
            <ReviewDuePill state={progress} />
            <WeeklyStreakChip state={progress} />
          </div>

          {step ? <UpNextCard step={step} tone="flat" className="mt-7" /> : null}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {step ? (
              <Button to={paths.units()} size="lg" variant="secondary">
                All units
              </Button>
            ) : returning ? (
              <>
                <Button to={paths.units()} size="lg" trailing={<ArrowRightIcon size={18} />}>
                  All units
                </Button>
                <Button to="/progress" size="lg" variant="secondary">
                  My progress
                </Button>
              </>
            ) : (
              <Button to={course.units[0] ? paths.unit(course, course.units[0]) : paths.units()} size="lg" trailing={<ArrowRightIcon size={18} />}>
                Start learning
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
