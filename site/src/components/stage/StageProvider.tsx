import { useCallback, useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react'
import { usePrefersReducedMotion } from '../ui/useMediaQuery'
import { StageContext } from './context'
import type { StageEngine } from './engine'
import { stageLessons } from './lessons'
import { StageFallback } from './StageFallback'
import { StageOverlay } from './StageOverlay'
import { StageStore } from './store'
import type { OverlayState, StageConfig } from './types'
import './stage.css'

/** Runs `run` once the page has painted and the browser has a quiet moment; returns a cancel. */
function afterFirstPaint(run: () => void): () => void {
  let frame = 0
  let timer = 0
  let idle = 0
  frame = requestAnimationFrame(() => {
    timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(run, { timeout: 1200 })
      else run()
    }, 0)
  })
  return () => {
    cancelAnimationFrame(frame)
    window.clearTimeout(timer)
    if (idle && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle)
  }
}

function hasWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

/**
 * The 3D ring of lesson covers behind the page (docs/REDESIGN.md section 5): one fixed canvas for
 * the whole app, shown while a page asks for it (useStagePage, useStageSection) and faded out
 * otherwise. three.js and the engine load in their own chunk after the first paint, and only once
 * a page wants the ring; without WebGL the ring is a still collage of covers. The canvas is
 * decoration (aria-hidden, never focusable); every lesson is also a normal link on the page.
 *
 * Page content renders above the ring in a positioned wrapper; the card in front of the ring has
 * an HTML overlay above the content (below the header and the tab bar).
 */
export function StageProvider({ children }: { children: ReactNode }): JSX.Element {
  const lessons = useMemo(() => stageLessons(), [])
  const reducedMotion = usePrefersReducedMotion()
  const [store] = useState(() => new StageStore())
  const [active, setActive] = useState<StageConfig | null>(null)
  const [lastActive, setLastActive] = useState<StageConfig | null>(null)
  const [wanted, setWanted] = useState(false)
  const [failed, setFailed] = useState(false)
  const [overlay, setOverlay] = useState<OverlayState | null>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<StageEngine | null>(null)
  const reducedRef = useRef(reducedMotion)

  useEffect(
    () =>
      store.connect((config) => {
        setActive(config)
        if (config) {
          setLastActive(config)
          setWanted(true)
        }
      }),
    [store],
  )

  useEffect(() => {
    reducedRef.current = reducedMotion
    engineRef.current?.setReducedMotion(reducedMotion)
  }, [reducedMotion])

  // the engine: loaded once a page first wants the ring, kept (asleep when hidden) until unmount
  useEffect(() => {
    if (!wanted || failed || lessons.length === 0) return
    const run: { cancelled: boolean; engine: StageEngine | null } = { cancelled: false, engine: null }
    const fail = () => {
      if (!run.cancelled) setFailed(true)
    }
    const cancelWait = afterFirstPaint(() => {
      if (run.cancelled) return
      if (!hasWebGL2()) return fail()
      import('./engine').then(({ createStageEngine }) => {
        const container = layerRef.current
        if (run.cancelled || !container) return
        const engine = createStageEngine({ container, lessons, reducedMotion: reducedRef.current, onOverlay: setOverlay, onFail: fail })
        run.engine = engine
        engineRef.current = engine
        store.attachEngine(engine)
      }, fail)
    })
    return () => {
      run.cancelled = true
      cancelWait()
      const engine = run.engine
      if (engine) {
        run.engine = null
        store.attachEngine(null)
        engine.dispose()
        engineRef.current = null
        setOverlay(null)
      }
    }
  }, [wanted, failed, lessons, store])

  const onHold = useCallback((kind: 'pointer' | 'focus', on: boolean) => engineRef.current?.holdOverlay(kind, on), [])

  return (
    <StageContext.Provider value={store.registry}>
      <div ref={layerRef} className="tg-stage-layer" data-stage-layer="" data-visible={active ? '' : undefined} aria-hidden="true" data-print-hide>
        {failed && wanted ? <StageFallback lessons={lessons} config={active ?? lastActive} /> : null}
      </div>
      <div className="tg-stage-page">{children}</div>
      <StageOverlay state={overlay} reducedMotion={reducedMotion} onHold={onHold} />
    </StageContext.Provider>
  )
}
