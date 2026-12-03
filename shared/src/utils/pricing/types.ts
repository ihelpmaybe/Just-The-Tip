import type { PatternId } from '../patterns'
import type { CapabilitySource } from '../patternFit'

/** Tip amount per pattern id (native units). */
export type PatternPrices = Record<string, number>

/**
 * Per physical toy tip prices (overrides patternPrices for that device).
 * toyId → patternId → amount. Lets two of the same product charge differently.
 */
export type ToyPatternPrices = Record<string, PatternPrices>

/** Personal rating 0–5 per pattern id. */
export type PatternRatings = Record<string, number>

/** Sorting for tip menu list */
export type MenuSort =
  | 'catalog'
  | 'duration-desc'
  | 'duration-asc'
  | 'price-desc'
  | 'price-asc'
  | 'rating-desc'
  | 'rating-asc'

export const MENU_SORTS: { id: MenuSort; label: string }[] = [
  { id: 'catalog', label: 'Catalog' },
  { id: 'duration-desc', label: 'Longest' },
  { id: 'duration-asc', label: 'Shortest' },
  { id: 'price-desc', label: 'Price high → low' },
  { id: 'price-asc', label: 'Price low → high' },
  { id: 'rating-desc', label: 'Rating high → low' },
  { id: 'rating-asc', label: 'Rating low → high' },
]

export function isMenuSort(v: unknown): v is MenuSort {
  return typeof v === 'string' && MENU_SORTS.some((s) => s.id === v)
}

export type BuzzPlan = {
  intensity: number
  durationMs: number
  pattern: PatternId
  label: string
  /** Which linked toy receives this tip (when multi-device menu). */
  toyId?: string
  /** Effective tip price that unlocked this pattern on that toy */
  price?: number
}

export type EnsureUniquePriceOpts = {
  round?: (n: number) => number
  step?: (n: number) => number
  tieBreak?: (a: string, b: string) => number
}

export type ResolveSkuOpts = {
  round?: (n: number) => number
  truncationStep?: (n: number) => number
}

export type PlanBuzzOptions = {
  /**
   * Linked buzzable toys. When non-empty, tips resolve to one (pattern, toy)
   * using each toy's own price sheet.
   */
  toys?: CapabilitySource[]
  toyPrices?: ToyPatternPrices
  disabledToys?: string[]
  /** Featured patterns sort first on each toy menu. */
  featured?: string[]
}

/** One concrete (pattern × toy) for Simulate — never re-ladders into vibes. */
export type SimTipJob = {
  amount: number
  pattern: PatternId
  name: string
  price: number
  toyId: string
  toyLabel: string
}