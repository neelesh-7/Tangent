import { useMemo, useRef } from 'react'
import { UnitsOverview } from '../components/course/UnitsOverview'
import { AccountStrip } from '../components/home/AccountStrip'
import { HomeHero } from '../components/home/HomeHero'
import { HowItWorks } from '../components/home/HowItWorks'
import { KeepGoing } from '../components/home/KeepGoing'
import { Quotes } from '../components/home/Quotes'
import { TestsAndExam } from '../components/home/TestsAndExam'
import '../components/home/home.css'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { STAGE_PRESETS, useStagePage } from '../components/stage'
import { DEFAULT_COURSE_SLUG, FEATURES } from '../config'
import { courses, getCourse } from '../content'
import { useScrollRefresh } from '../lib/motion'
import { hasCourseActivity, nextStep } from '../lib/nextStep'
import { useProgress } from '../lib/progress/store'

/**
 * The home page over the 3D ring of lesson covers (docs/REDESIGN.md section 6): the hero, the
 * units (rows whose lessons slide down), Keep going (returning visitors), Tests and exam, How
 * Tangent works, the quotes (hidden until approved) and the account strip. Each section sets the
 * ring as it scrolls in; text over the ring carries a soft shadow (home.css).
 */
export default function HomePage() {
  useDocumentTitle(null)
  useStagePage(STAGE_PRESETS.hero)
  const rootRef = useRef<HTMLDivElement>(null)
  useScrollRefresh(rootRef)
  const progress = useProgress()
  const flagship = getCourse(DEFAULT_COURSE_SLUG) ?? courses[0]
  const returning = hasCourseActivity(progress, flagship)
  // home only: a due mastery challenge may take the Up next slot
  const step = useMemo(() => nextStep(progress, flagship, undefined, { challenge: true }), [progress, flagship])

  return (
    <div ref={rootRef} className="tg-ring-text">
      <HomeHero course={flagship} progress={progress} returning={returning} step={step} />
      <UnitsOverview course={flagship} />
      {returning ? <KeepGoing course={flagship} progress={progress} step={step} /> : null}
      <TestsAndExam course={flagship} progress={progress} />
      <HowItWorks />
      <Quotes />
      {FEATURES.accounts ? <AccountStrip /> : null}
    </div>
  )
}
