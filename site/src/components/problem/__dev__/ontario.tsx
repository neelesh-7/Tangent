/**
 * Dev-only harness (not part of the app build) for the timed Ontario-style unit
 * test, the practice loop (try again, bonus question), the sectioned worksheet
 * and the spaced review, using the categorised fixture lesson.
 * Open /src/components/problem/__dev__/ontario.html?view=test|practice|worksheet|review
 * on the Vite dev server.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '../../../index.css'
import { registerOntarioFixtures } from '../__fixtures__/ontarioQuiz'
import { OntarioHarness } from './OntarioHarness'

registerOntarioFixtures()

const params = new URLSearchParams(window.location.search)
const view = params.get('view') ?? 'test'
const seed = params.get('seed')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MemoryRouter initialEntries={[seed ? `/?seed=${seed}` : '/']}>
      <OntarioHarness view={view} />
    </MemoryRouter>
  </StrictMode>,
)
