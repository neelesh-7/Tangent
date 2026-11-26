import { createContext } from 'react'
import type { StageRegistry } from './store'

/** The provider's registry; null outside a StageProvider (the hooks then do nothing). */
export const StageContext = createContext<StageRegistry | null>(null)
