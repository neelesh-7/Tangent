/**
 * Dev only: the ring on its own, for checking it in the browser. With the dev server running
 * (`npm run dev`), open /src/components/stage/__dev__/stage.html. Tall sections switch the ring
 * between the presets as they scroll in; the bar at the top switches the theme, reduced motion and
 * the ring itself; the lesson links in "Units" bring their card forward on focus.
 * Not part of the app's build (nothing imports it).
 */
import '../../../index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { applyMotionPreference } from '../../../lib/progress/preferences'
import { applyTheme } from '../../layout/theme'
import { StageProvider } from '..'
import { Harness } from './Harness'

applyTheme()
applyMotionPreference()

// ?nowebgl: act as a browser without WebGL, to check the still collage
if (new URLSearchParams(window.location.search).has('nowebgl')) {
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
    if (type === 'webgl2' || type === 'webgl') return null
    return (getContext as (this: HTMLCanvasElement, ...args: unknown[]) => RenderingContext | null).call(this, type, ...rest)
  } as typeof getContext
}

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <BrowserRouter>
        <StageProvider>
          <Harness />
        </StageProvider>
      </BrowserRouter>
    </StrictMode>,
  )
}
