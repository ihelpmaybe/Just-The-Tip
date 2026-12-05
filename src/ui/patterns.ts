import { toyChannelLabels } from '../utils/patternFit'
import { shortToyLabel } from '../utils/toySilhouettes'
import {
  MENU_SORTS,
  type MenuSort,
} from '../utils/pricing'
import type { DeviceToy } from '../device/controller'

export function buildPatternStarRow(
  name: string,
  rating: number,
  onRate: (stars: number) => void,
): HTMLElement {
  const row = document.createElement('div')
  row.className = 'pattern-stars'
  row.setAttribute('role', 'group')
  row.setAttribute('aria-label', `Rating for ${name}`)

  const picker = document.createElement('div')
  picker.className = 'pattern-stars-picker'

  for (let n = 1; n <= 5; n++) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'pattern-star'
    btn.classList.toggle('on', n <= rating)
    btn.setAttribute('aria-label', n === 1 ? '1 star' : `${n} stars`)
    btn.setAttribute('aria-pressed', n <= rating ? 'true' : 'false')
    btn.dataset.n = String(n)
    btn.textContent = '★'
    btn.title =
      n === rating ? `Clear rating (now ${rating})` : `Rate ${n} of 5`
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      onRate(n === rating ? 0 : n)
    })
    picker.append(btn)
  }

  const summary = document.createElement('button')
  summary.type = 'button'
  summary.className = 'pattern-stars-summary'
  summary.textContent = `${rating}/5`
  summary.title = rating
    ? `${rating} of 5 — hover to change`
    : 'Not rated — hover to rate'
  summary.setAttribute(
    'aria-label',
    rating ? `${name} rated ${rating} of 5` : `${name} not rated`,
  )
  summary.addEventListener('click', (e) => {
    e.stopPropagation()
    const first = picker.querySelector<HTMLButtonElement>('.pattern-star')
    first?.focus()
  })

  row.append(summary, picker)
  return row
}

export function fillMenuSortSelect(
  sel: HTMLSelectElement,
  current: MenuSort,
) {
  sel.replaceChildren()
  for (const s of MENU_SORTS) {
    const opt = document.createElement('option')
    opt.value = s.id
    opt.textContent = s.label
    if (s.id === current) opt.selected = true
    sel.append(opt)
  }
}

/** Tip-menu toy filter: search to add toys (tabs live on the pattern list). */
export function paintMenuToyTicks(
  root: HTMLElement,
  opts: {
    toys: DeviceToy[]
    selectedIds: string[]
  },
  onChange: (nextIds: string[]) => void,
) {
  root.classList.add('menu-toy-picker')
  root.classList.remove('menu-toy-list', 'menu-toy-tiles')

  let chips = root.querySelector<HTMLElement>('.menu-toy-chips')
  let search = root.querySelector<HTMLInputElement>('#menu-toy-search')
  let results = root.querySelector<HTMLElement>('.menu-toy-results')

  if (!chips || !search || !results) {
    root.replaceChildren()
    chips = document.createElement('div')
    chips.className = 'menu-toy-chips'
    chips.id = 'menu-toy-chips'

    const field = document.createElement('label')
    field.className = 'field menu-toy-search-field'
    const cap = document.createElement('span')
    cap.className = 'visually-hidden'
    cap.textContent = 'Search toys'
    search = document.createElement('input')
    search.id = 'menu-toy-search'
    search.type = 'search'
    search.placeholder = 'Search toys… (e.g. Lush, Nora)'
    search.autocomplete = 'off'
    search.spellcheck = false
    field.append(cap, search)

    results = document.createElement('div')
    results.className = 'menu-toy-results'
    results.id = 'menu-toy-results'
    results.setAttribute('role', 'listbox')
    results.setAttribute('aria-label', 'Matching toys')

    root.append(chips, field, results)
  }

  // Selected toys render as pattern tabs below — keep this slot empty.
  chips.replaceChildren()
  chips.hidden = true
  chips.removeAttribute('role')
  chips.removeAttribute('aria-label')

  const byId = new Map(
    opts.toys.filter((t) => t.id).map((t) => [t.id!, t] as const),
  )
  const selected = opts.selectedIds.filter((id) => byId.has(id))
  const selectedSet = new Set(selected)

  const queryNorm = () =>
    search!.value
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim()

  const paintResults = () => {
    const q = queryNorm()
    results!.replaceChildren()
    if (!q) {
      results!.hidden = true
      return
    }

    const matches = opts.toys
      .map((t) => {
        if (!t.id || selectedSet.has(t.id)) return { t, score: 0 }
        const label = shortToyLabel(t.name || '', t.toyType, t.id).toLowerCase()
        const type = String(t.toyType || '')
          .toLowerCase()
          .replace(/[_-]+/g, ' ')
        const name = String(t.name || '')
          .toLowerCase()
          .replace(/[_-]+/g, ' ')
        let score = 0
        // Prefer real spelling: start of name/type first. Mid-string
        // "g"→Ridge/Edge only after a few letters.
        if (label === q || name === q || type === q) score = 100
        else if (label.startsWith(q) || name.startsWith(q)) score = 90
        else if (type.startsWith(q)) score = 80
        else if (
          label.split(/\s+/).some((w) => w.startsWith(q)) ||
          name.split(/\s+/).some((w) => w.startsWith(q)) ||
          type.split(/\s+/).some((w) => w.startsWith(q))
        ) {
          score = 70
        } else if (
          q.length >= 3 &&
          (label.includes(q) || name.includes(q) || type.includes(q))
        ) {
          score = 40
        }
        return { t, score }
      })
      .filter((row) => row.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          shortToyLabel(a.t.name || '', a.t.toyType, a.t.id).localeCompare(
            shortToyLabel(b.t.name || '', b.t.toyType, b.t.id),
          ),
      )
      .map((row) => row.t)

    if (!matches.length) {
      results!.hidden = false
      const empty = document.createElement('p')
      empty.className = 'menu-toy-results-empty'
      empty.textContent = 'No matching toys'
      results!.append(empty)
      return
    }

    results!.hidden = false
    const limit = 6
    for (const t of matches.slice(0, limit)) {
      const label = shortToyLabel(t.name || '', t.toyType, t.id)
      const family = toyChannelLabels(t)
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'menu-toy-result'
      btn.setAttribute('role', 'option')
      btn.setAttribute('aria-label', `Add ${label}`)
      const name = document.createElement('span')
      name.className = 'menu-toy-result-name'
      name.textContent = label
      const meta = document.createElement('span')
      meta.className = 'menu-toy-result-caps'
      meta.textContent = family
      btn.append(name, meta)
      btn.addEventListener('click', () => {
        if (!t.id || selectedSet.has(t.id)) return
        const next = [...selected, t.id]
        search!.value = ''
        onChange(next)
      })
      results!.append(btn)
    }
    if (matches.length > limit) {
      const more = document.createElement('p')
      more.className = 'menu-toy-results-more'
      more.textContent = `${matches.length - limit} more — refine search`
      results!.append(more)
    }
  }

  search.oninput = () => paintResults()
  search.onkeydown = (e) => {
    if (e.key === 'Escape') {
      search!.value = ''
      paintResults()
      search!.blur()
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      const first = results!.querySelector<HTMLButtonElement>('.menu-toy-result')
      first?.click()
    }
  }

  paintResults()

  if (!opts.toys.length) {
    results.hidden = false
    results.replaceChildren()
    const empty = document.createElement('p')
    empty.className = 'menu-toy-results-empty'
    empty.textContent = 'No toys available.'
    results.append(empty)
  }
}

export { paintPatternList } from './patternsList'
