import katex from 'katex'

/**
 * KaTeX rendering with a small LRU cache. `trust: false` blocks \href,
 * \includegraphics, \htmlClass and friends, so the output is safe to inject.
 */
const CACHE_LIMIT = 800
const cache = new Map<string, string>()

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

export function renderTex(latex: string, display = false): string {
  const key = (display ? 'D:' : 'I:') + latex
  const hit = cache.get(key)
  if (hit !== undefined) {
    // refresh recency
    cache.delete(key)
    cache.set(key, hit)
    return hit
  }
  let html: string
  try {
    html = katex.renderToString(latex, {
      displayMode: display,
      throwOnError: false,
      trust: false,
      strict: 'ignore',
      output: 'htmlAndMathml',
      maxExpand: 500,
      maxSize: 20,
    })
  } catch {
    html = `<code class="tg-tex-error">${escapeHtml(latex)}</code>`
  }
  cache.set(key, html)
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  return html
}
