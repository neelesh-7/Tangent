import { useEffect } from 'react'
import { useRouteError } from 'react-router-dom'
import { statsRouteError } from '../../lib/stats'
import { paths } from '../course/courseHelpers'
import { Button } from '../ui/Button'
import { ArrowRightIcon, HomeIcon, RotateIcon } from '../ui/Icon'
import { PageHeader } from '../ui/PageHeader'
import { Container } from './Container'
import { useDocumentTitle } from './useDocumentTitle'

/**
 * Shown instead of a page that crashed while rendering (React Router's
 * errorElement). Plain words, no stack trace; the learner's progress is safe
 * in the browser, so the way out is a reload, the home page or the units.
 * A page title in the new look (docs/REDESIGN.md section 6), with no motion
 * and no ring: nothing here loads more code than the page already has.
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
    <Container size="wide" className="pb-[calc(3rem+4vw)]">
      <PageHeader
        title="Something went wrong on this page."
        reveal={false}
        description="Your progress is still saved on this device. Reloading usually fixes it; if it keeps happening, the home page will get you going again."
        actions={
          <>
            <Button size="lg" onClick={() => window.location.reload()} leading={<RotateIcon size={18} />}>
              Reload the page
            </Button>
            <Button to="/" size="lg" variant="secondary" leading={<HomeIcon size={18} />}>
              Back to home
            </Button>
            <Button to={paths.units()} size="lg" variant="ghost" trailing={<ArrowRightIcon size={18} />}>
              All units
            </Button>
          </>
        }
      />
    </Container>
  )
}
