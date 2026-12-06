/**
 * GitHub Pages / *.github.io = showcase peek (same posture as Hearts Gallery / HEXmob).
 * Real tip-to-buzz (toys, Lovense bridge, OBS live) stays on the operator PC.
 */
export function isPagesShowcase(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (/\.github\.io$/i.test(window.location.hostname)) return true
  } catch {
    /* ignore */
  }
  return import.meta.env.VITE_PAGES_SHOWCASE === '1'
}

export const SHOWCASE_BANNER_HTML = `
  <div class="showcase-banner" role="status">
    <strong>Showcase peek</strong>
    — look only. Tip-to-buzz runs on your PC, not on this page.
    <a href="https://github.com/ihelpmaybe/Just-The-Tip/releases">Windows Setup</a>
    (or clone the repo) → install locally → Start watching.
  </div>
`
