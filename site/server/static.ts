/**
 * Static files: lesson media (with HTTP Range support for video seeking) and,
 * in production, the built SPA with history-API fallback (unless SERVE_SPA=0:
 * the API host, which gets `apiHostNoindex` instead).
 */
import express from 'express'
import type { RequestHandler, Response, Router } from 'express'
import { basename, join } from 'node:path'

const DAY_SECONDS = 24 * 60 * 60

/**
 * /media/* — videos, posters, captions. express.static (send) answers Range
 * requests with 206 + Content-Range and sets ETag/Last-Modified.
 */
export function mediaHandler(mediaDir: string): RequestHandler {
  return express.static(mediaDir, {
    index: false,
    redirect: false,
    dotfiles: 'ignore',
    fallthrough: false,
    acceptRanges: true,
    setHeaders(res: Response) {
      res.setHeader('Cache-Control', `public, max-age=${DAY_SECONDS}`)
    },
  })
}

/**
 * For the API host (SERVE_SPA=0, e.g. api.stayonthetangent.ca), which serves no site:
 * every response carries `X-Robots-Tag: noindex`, and /robots.txt disallows everything,
 * so nothing on it ends up in search results. Mount it after the security headers and
 * before /api, /media and the 404 handler.
 */
export function apiHostNoindex(): Router {
  const router = express.Router()
  router.use((_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex')
    next()
  })
  router.get('/robots.txt', (_req, res) => {
    res.setHeader('Cache-Control', `public, max-age=${DAY_SECONDS}`)
    res.type('text/plain').send('User-agent: *\nDisallow: /\n')
  })
  return router
}

function noCacheForIndex(res: Response, path: string): void {
  if (basename(path) === 'index.html') res.setHeader('Cache-Control', 'no-cache')
}

/**
 * Serves dist/: hashed /assets/* cached for a year, other files for an hour,
 * index.html never cached. Any other GET/HEAD (not /api, not /media) gets
 * index.html so client-side routes like /practice/mcv4u.u1.l1 work on reload.
 */
export function spaRouter(distDir: string): Router {
  const router = express.Router()
  const indexFile = join(distDir, 'index.html')

  router.use(
    '/assets',
    express.static(join(distDir, 'assets'), {
      index: false,
      redirect: false,
      fallthrough: false,
      immutable: true,
      maxAge: '1y',
    }),
  )

  router.use(
    express.static(distDir, {
      index: false,
      redirect: false,
      maxAge: '1h',
      setHeaders: noCacheForIndex,
    }),
  )

  router.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    if (/^\/(api|media)(\/|$)/.test(req.path)) return next()
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(indexFile, (err) => {
      if (err) next(err)
    })
  })

  return router
}
