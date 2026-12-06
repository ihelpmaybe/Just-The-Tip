/** Keep Tab cycling inside an open dialog; restore focus on release. */
const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

function visibleFocusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => {
    if (el.closest('[hidden]')) return false
    const style = window.getComputedStyle(el)
    return style.display !== 'none' && style.visibility !== 'hidden'
  })
}

export function trapFocus(root: HTMLElement): () => void {
  const prev = document.activeElement as HTMLElement | null

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Tab') return
    const nodes = visibleFocusables(root)
    if (!nodes.length) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  root.addEventListener('keydown', onKey)
  return () => {
    root.removeEventListener('keydown', onKey)
    if (prev && typeof prev.focus === 'function') {
      try {
        prev.focus()
      } catch {
        /* element may be gone */
      }
    }
  }
}
