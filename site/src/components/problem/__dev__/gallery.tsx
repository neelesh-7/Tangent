/**
 * Dev-only gallery for the problem UI (not part of the app build). Open
 * /src/components/problem/__dev__/gallery.html on the Vite dev server.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '../../../index.css'
import { GalleryApp } from './GalleryApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MemoryRouter>
      <GalleryApp />
    </MemoryRouter>
  </StrictMode>,
)
