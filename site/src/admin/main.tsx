import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import { applyTheme } from '../components/layout/theme'
import { AdminApp } from './AdminApp'

// the saved light or dark choice (the shell's header switches it), before the first render
applyTheme()

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element in admin.html')

createRoot(root).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>,
)
