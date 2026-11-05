/**
 * Dev-only harness (not part of the app build) for the Ontario-style quiz, the
 * practice bonus question, the sectioned worksheet and the spaced review, using
 * the categorised fixture lesson (real skills don't carry categories yet).
 * Open /src/components/problem/__dev__/ontario.html?view=quiz|practice|worksheet|review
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
const view = params.get('view') ?? 'quiz'
const seed = params.get('seed')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MemoryRouter initialEntries={[seed ? `/?seed=${seed}` : '/']}>
      <OntarioHarness view={view} />
    </MemoryRouter>
  </StrictMode>,
)
