/**
 * Dev only: every UI kit component and variant on one page, for checking them in the browser.
 * With the dev server running (`npm run dev`), open /src/components/ui/__dev__/kit.html. The bar
 * at the top switches the theme (grey or graphite) and reduced motion; ?theme=light or ?theme=dark
 * in the address forces one on load. Not part of the app's build (nothing imports it).
 */
import '../../../index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { applyMotionPreference } from '../../../lib/progress/preferences'
import { applyTheme } from '../../layout/theme'
import { KitGallery } from './KitGallery'

const forced = new URLSearchParams(window.location.search).get('theme')
applyTheme(forced === 'light' || forced === 'dark' ? forced : undefined)
applyMotionPreference()

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <BrowserRouter>
        <KitGallery />
      </BrowserRouter>
    </StrictMode>,
  )
}
