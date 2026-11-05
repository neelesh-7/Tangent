/**
 * Dev-only harness (not part of the app build) for ReportButton in its three placements.
 * Open /src/components/feedback/__dev__/report.html on the Vite dev server (with the API running).
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../../../index.css'
import { ReportButton } from '../ReportButton'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main className="mx-auto max-w-xl space-y-8 bg-canvas px-4 py-8 text-ink">
      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-semibold">Feedback panel (kind: problem)</h2>
        <ReportButton context={{ kind: 'problem', lessonId: 'mcv4u.u1.l2', skillId: 'power-rule', seed: 48213, difficulty: 2 }} />
      </section>
      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-semibold">Lesson page (kind: lesson, button)</h2>
        <ReportButton variant="button" context={{ kind: 'lesson', lessonId: 'mcv4u.u1.l2' }} />
      </section>
      <footer className="text-sm">
        <ReportButton context={{ kind: 'site' }} />
      </footer>
    </main>
  </StrictMode>,
)
