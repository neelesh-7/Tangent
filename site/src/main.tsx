import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { applyTheme } from './components/layout/theme'
import { applyMotionPreference } from './lib/progress/preferences'

// index.html already set data-theme before first paint; this also syncs the
// browser-chrome colour now that the stylesheet (and its tokens) are loaded.
applyTheme()
// Settings → "Always reduce motion" (data-reduce-motion on <html>; index.css reads it).
applyMotionPreference()

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element in index.html')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
