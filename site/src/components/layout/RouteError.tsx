import { useEffect } from 'react'
import { useRouteError } from 'react-router-dom'
import { statsRouteError } from '../../lib/stats'
import { Button } from '../ui/Button'
import { HomeIcon, RotateIcon } from '../ui/Icon'
import { Container } from './Container'
import { useDocumentTitle } from './useDocumentTitle'

/**
 * Shown instead of a page that crashed while rendering (React Router's
 * errorElement). Plain words, no stack trace; the learner's progress is safe
 * in the browser, so the way out is a reload or the home page.
 */
export function RouteError() {
  const error = useRouteError()
  useDocumentTitle('Something went wrong')
  useEffect(() => {
    // still visible to whoever is debugging, never to the learner
    console.error(error)
    // anonymous counts: which kind of page crashed (never the error itself)
    statsRouteError()
  }, [error])
  return (
    <Container className="py-14 sm:py-20">
      <div className="max-w-xl">
        <h1 className="text-3xl font-extrabold leading-tight text-ink sm:text-4xl">Something went wrong on this page.</h1>
        <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
          Your progress is still saved on this device. Reloading usually fixes it; if it keeps happening, the home page will get you going again.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button size="lg" onClick={() => window.location.reload()} leading={<RotateIcon size={18} />}>
            Reload the page
          </Button>
          <Button to="/" size="lg" variant="secondary" leading={<HomeIcon size={18} />}>
            Back to home
          </Button>
        </div>
      </div>
    </Container>
  )
}
