/**
 * Dev-only harness (not part of the app build) for the lesson page's coming-soon view. The site only
 * publishes recorded lessons, so no address reaches it today; this renders it from the full course
 * plan. Open /src/components/lesson/__dev__/coming-soon.html on the Vite dev server; ?lesson=<slug>
 * picks the lesson (default: the first one not yet recorded).
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '../../../index.css'
import { mcv4u } from '../../../content/mcv4u/course'
import { ComingSoonLesson } from '../../course/ComingSoonLesson'
import { Container } from '../../layout/Container'

const slug = new URLSearchParams(window.location.search).get('lesson')
const all = mcv4u.units.flatMap((unit) => unit.lessons.map((lesson) => ({ unit, lesson })))
const pick = all.find(({ lesson }) => (slug ? lesson.slug === slug : lesson.status !== 'ready')) ?? all[0]

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MemoryRouter>
      <main className="min-h-dvh bg-canvas text-ink">
        <Container size="wide" className="pb-[calc(1.5rem+2vw)] pt-4 sm:pt-6">
          <ComingSoonLesson course={mcv4u} unit={pick.unit} lesson={pick.lesson} />
        </Container>
      </main>
    </MemoryRouter>
  </StrictMode>,
)
