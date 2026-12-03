import { patternNeeds, PATTERNS } from '../patterns'
import {
  patternFamily,
  patternFitsToy,
  toyMenuFamilies,
  type CapabilitySource,
  type ToyFamily,
} from '../patternFit'
export const DEFAULT_SHIP_MENU_PATTERNS = 10

/** @deprecated Use {@link DEFAULT_SHIP_MENU_PATTERNS} — not a runtime cap. */
export const MAX_PATTERNS_PER_TOY = DEFAULT_SHIP_MENU_PATTERNS

/** Starter set spans every pattern family so multi-function toys get rows on day one. */
const SHIP_PATTERN_FAMILIES: ToyFamily[] = [
  'vibe',
  'multi',
  'rotate',
  'air',
  'thrust',
]

function patternDurationSec(p: { timeSec?: number; intervalMs?: number; strengths?: unknown[] }): number {
  if (typeof p.timeSec === 'number' && p.timeSec > 0) return p.timeSec
  const steps = Math.max(1, p.strengths?.length || 1)
  return ((p.intervalMs || 400) * steps) / 1000
}

function compareMenuRank(
  a: (typeof PATTERNS)[number],
  b: (typeof PATTERNS)[number],
  featured: Set<string>,
): number {
  const fa = featured.has(a.id) ? 0 : 1
  const fb = featured.has(b.id) ? 0 : 1
  if (fa !== fb) return fa - fb
  const da = patternDurationSec(a)
  const db = patternDurationSec(b)
  if (da !== db) return da - db
  return a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
}

/**
 * Stable ranking used by shared tip menus: featured first, then shortest
 * duration. Membership stays put when the sort dropdown changes.
 */
function rankMenuPatterns(
  pool: (typeof PATTERNS)[number][],
  featured: Set<string>,
  limit?: number,
): (typeof PATTERNS)[number][] {
  const out = [...pool]
  out.sort((a, b) => compareMenuRank(a, b, featured))
  if (limit === undefined) return out
  return out.slice(0, Math.max(1, Math.round(limit)))
}

function activeFamiliesInPool(
  pool: (typeof PATTERNS)[number][],
  families: ToyFamily[],
  excludeIds: Set<string>,
): ToyFamily[] {
  return families.filter((f) =>
    pool.some(
      (p) => !excludeIds.has(p.id) && patternFamily(patternNeeds(p)) === f,
    ),
  )
}

/**
 * Top-N with a few patterns from each requested family (shortest in each),
 * then fill leftover slots with shortest overall. Featured rows win first.
 */
function rankBalancedMenuPatterns(
  pool: (typeof PATTERNS)[number][],
  featured: Set<string>,
  limit: number | undefined,
  families: ToyFamily[],
): (typeof PATTERNS)[number][] {
  if (limit === undefined || limit <= 0) {
    return rankMenuPatterns(pool, featured, limit)
  }

  const featuredRows = pool
    .filter((p) => featured.has(p.id))
    .sort((a, b) => compareMenuRank(a, b, featured))
  const out: (typeof PATTERNS)[number][] = featuredRows.slice(0, limit)
  const pickedIds = new Set(out.map((p) => p.id))
  if (out.length >= limit) return out.slice(0, limit)

  let remaining = limit - out.length
  const active = activeFamiliesInPool(pool, families, pickedIds)

  if (active.length <= 1) {
    const filler = pool
      .filter((p) => !pickedIds.has(p.id))
      .sort((a, b) => compareMenuRank(a, b, featured))
      .slice(0, remaining)
    out.push(...filler)
    return out.slice(0, limit)
  }

  const perFamily = Math.max(1, Math.floor(remaining / active.length))
  for (const f of active) {
    const rows = pool
      .filter(
        (p) =>
          !pickedIds.has(p.id) && patternFamily(patternNeeds(p)) === f,
      )
      .sort((a, b) => compareMenuRank(a, b, featured))
    const take = Math.min(rows.length, perFamily)
    for (let i = 0; i < take && out.length < limit; i++) {
      out.push(rows[i]!)
      pickedIds.add(rows[i]!.id)
    }
  }

  remaining = limit - out.length
  if (remaining > 0) {
    const filler = pool
      .filter((p) => !pickedIds.has(p.id))
      .sort((a, b) => compareMenuRank(a, b, featured))
      .slice(0, remaining)
    out.push(...filler)
  }
  return out.slice(0, limit)
}

/**
 * Per-toy top-N: featured first, then a few patterns per function the toy
 * supports (vibe + rotate on Nora, vibe + air on Max, etc.).
 */
function rankToyMenuPatterns(
  pool: (typeof PATTERNS)[number][],
  featured: Set<string>,
  limit: number | undefined,
  toy: CapabilitySource,
): (typeof PATTERNS)[number][] {
  const families = toyMenuFamilies(toy)
  if (families.length <= 1) {
    return rankMenuPatterns(pool, featured, limit)
  }
  return rankBalancedMenuPatterns(pool, featured, limit, families)
}

/**
 * Enabled tip-menu patterns for one toy: fitting rows, featured first,
 * specialty family reserved when `limit` is set, then shortest duration.
 * With no `limit`, every enabled fitting pattern is included.
 */
export function patternsForToyMenu(
  toy: CapabilitySource,
  opts?: {
    disabled?: string[]
    featured?: string[]
    /** When false, Off patterns stay out (paint / tip match). Default true for the studio list. */
    includeDisabled?: boolean
    /** When set, keep only the top-N ranked rows (used for fresh-install defaults). */
    limit?: number
  },
): (typeof PATTERNS)[number][] {
  const limit =
    opts?.limit === undefined
      ? undefined
      : Math.max(1, Math.round(opts.limit))
  const disabled = new Set(opts?.disabled || [])
  const featured = new Set(opts?.featured || [])
  const includeDisabled = opts?.includeDisabled !== false
  const pool = PATTERNS.filter((p) => {
    if (!includeDisabled && disabled.has(p.id)) return false
    return patternFitsToy(patternNeeds(p), toy, p.forProducts)
  })
  return rankToyMenuPatterns(pool, featured, limit, toy)
}

/** Enabled patterns for the shared (no-toy-tab) menu. */
export function patternsForSharedMenu(opts?: {
  disabled?: string[]
  featured?: string[]
  includeDisabled?: boolean
  /** When set, keep only the top-N ranked rows (used for fresh-install defaults). */
  limit?: number
}): (typeof PATTERNS)[number][] {
  const limit =
    opts?.limit === undefined
      ? undefined
      : Math.max(1, Math.round(opts.limit))
  const disabled = new Set(opts?.disabled || [])
  const featured = new Set(opts?.featured || [])
  const includeDisabled = opts?.includeDisabled !== false
  const pool = PATTERNS.filter((p) => includeDisabled || !disabled.has(p.id))
  if (limit === undefined) {
    return rankMenuPatterns(pool, featured, limit)
  }
  return rankBalancedMenuPatterns(pool, featured, limit, SHIP_PATTERN_FAMILIES)
}

/** Pattern ids off the menu so a fresh install ships with a short starter set. */
export function defaultShipDisabledPatterns(
  count: number = DEFAULT_SHIP_MENU_PATTERNS,
): string[] {
  const limit = Math.max(1, Math.round(count))
  const keep = new Set(
    rankBalancedMenuPatterns(
      PATTERNS,
      new Set(),
      limit,
      SHIP_PATTERN_FAMILIES,
    ).map((p) => p.id),
  )
  return PATTERNS.filter((p) => !keep.has(p.id)).map((p) => p.id)
}
