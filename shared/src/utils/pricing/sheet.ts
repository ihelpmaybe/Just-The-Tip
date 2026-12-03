import {
  isPatternId,
  patternDurationMs,
  type PatternId,
  PATTERNS,
} from '../patterns'
import type {
  EnsureUniquePriceOpts,
  PatternPrices,
  PatternRatings,
  ToyPatternPrices,
} from './types'

/** Compact tip numbers for narrow phone rows (20000 â†’ 20k). */
export function formatMenuPrice(n: number): string {
  if (!Number.isFinite(n)) return '0'
  const v = Math.max(0, n)
  if (v >= 1_000_000)
    return `${(v / 1_000_000).toFixed(v >= 10_000_000 ? 0 : 1)}M`
  if (v >= 10_000) return `${(v / 1000).toFixed(v >= 100_000 ? 0 : 1)}k`
  if (v >= 1000)
    return v.toLocaleString(undefined, { maximumFractionDigits: 0 })
  if (v >= 10)
    return v.toLocaleString(undefined, { maximumFractionDigits: 2 })
  return v.toLocaleString(undefined, {
    maximumFractionDigits: 4,
    minimumFractionDigits: 0,
  })
}

export function defaultPatternPrices(): PatternPrices {
  const out: PatternPrices = {}
  for (const p of PATTERNS) out[p.id] = p.price
  return out
}

/** Catalog / def ladder floor (lowest positive built-in tip). */
export function catalogBasePrice(): number {
  let min = Infinity
  for (const p of PATTERNS) {
    const n = Number(p.price)
    if (Number.isFinite(n) && n > 0 && n < min) min = n
  }
  return Number.isFinite(min) ? min : 1
}

/** Catalog / def ladder ceiling (highest built-in tip). */
export function catalogTopPrice(): number {
  let max = 0
  for (const p of PATTERNS) {
    const n = Number(p.price)
    if (Number.isFinite(n) && n > max) max = n
  }
  return max > 0 ? max : catalogBasePrice()
}

/** Shortest live pattern length (ms) — Scale menu floor. */
export function catalogShortestMs(): number {
  let min = Infinity
  for (const p of PATTERNS) {
    const n = patternDurationMs(p.id)
    if (Number.isFinite(n) && n > 0 && n < min) min = n
  }
  return Number.isFinite(min) ? min : 1000
}

/** Longest live pattern length (ms) — Scale menu ceiling. */
export function catalogLongestMs(): number {
  let max = 0
  for (const p of PATTERNS) {
    const n = patternDurationMs(p.id)
    if (Number.isFinite(n) && n > max) max = n
  }
  return max > 0 ? max : catalogShortestMs()
}

/** Quantize tip amounts the same way ladders and menus display them. */
export function roundTipAmount(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0
  // Cheap meme coins → whole tokens; stables / mid prices keep cents.
  if (n >= 1000) return Math.round(n)
  if (n >= 10) return Math.round(n * 100) / 100
  return Math.round(n * 10_000) / 10_000
}

/**
 * Last digit wallet UIs typically drop when they truncate a send.
 * Whole tokens for meme-size amounts; cents for everything else.
 */
export function skuTruncationStep(n: number): number {
  const v = Math.max(0, Number(n) || 0)
  if (v >= 1000) return 1
  return 0.01
}

/**
 * Minimum bump when resolving duplicate prices on a tip sheet.
 * Two truncation units so a chopped send cannot land on the neighbor SKU.
 */
export function tipPriceStep(n: number): number {
  return skuTruncationStep(n) * 2
}

/** Quantize USD targets for coin-reward paint rows. */
export function roundUsdTarget(n: number): number {
  return Math.round(Math.max(0, n) * 100) / 100
}

/** Minimum bump when resolving duplicate USD targets on a coin sheet. */
export function usdTargetStep(_n: number): number {
  return 0.02
}

function priceBucketKey(n: number): string {
  return String(Math.round(n * 1e9) / 1e9)
}

/** Stable tie-break: shortest duration, then name, then id. */
export function patternTieBreak(a: string, b: string): number {
  const da = patternDurationMs(a as PatternId) || 0
  const db = patternDurationMs(b as PatternId) || 0
  if (da !== db) return da - db
  const na = PATTERNS.find((p) => p.id === a)?.name || a
  const nb = PATTERNS.find((p) => p.id === b)?.name || b
  if (na !== nb) return na.localeCompare(nb)
  return a.localeCompare(b)
}

/** Tolerant price compare (pool quote floats vs integer tip menu). */
export function pricesEqual(a: number, b: number): boolean {
  if (a === b) return true
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  const scale = Math.max(1, Math.abs(a), Math.abs(b))
  return Math.abs(a - b) <= scale * 1e-9
}

/**
 * Deterministic auto-bump: within one sheet, every entry gets a unique
 * quantized price. Earlier tie-break entries keep their target; later ones
 * nudge upward by the sheet step size.
 */
export function ensureUniquePriceSheet(
  entries: Array<{ id: string; price: number }>,
  opts?: EnsureUniquePriceOpts,
): Record<string, number> {
  const round = opts?.round ?? roundTipAmount
  const step = opts?.step ?? tipPriceStep
  const tieBreak = opts?.tieBreak ?? patternTieBreak
  const sorted = [...entries].sort((a, b) => {
    const dp = round(a.price) - round(b.price)
    if (dp !== 0) return dp
    return tieBreak(a.id, b.id)
  })
  const used = new Set<string>()
  const out: Record<string, number> = {}
  for (const { id, price } of sorted) {
    let next = round(Math.max(0, price))
    let guard = 0
    while (used.has(priceBucketKey(next)) && guard < 100_000) {
      next = round(next + step(next))
      guard++
    }
    used.add(priceBucketKey(next))
    out[id] = next
  }
  return out
}

/** Repair one stored pattern price map so listed ids are SKU-unique. */
export function ensureUniquePatternPriceMap(
  prices: PatternPrices,
  patternIds?: string[],
): PatternPrices {
  const ids = patternIds?.length ? patternIds : PATTERNS.map((p) => p.id)
  const entries = ids.map((id) => ({
    id,
    price: patternMenuPrice(id, prices),
  }))
  const unique = ensureUniquePriceSheet(entries)
  const next = { ...prices }
  for (const id of ids) {
    const v = unique[id]
    if (v != null) next[id] = v
  }
  return next
}

/** Repair the effective price sheet for one toy tab (sparse overrides). */
export function ensureUniqueEffectiveToySheet(
  basePrices: PatternPrices,
  toyPrices: ToyPatternPrices,
  toyId: string,
  patternIds: string[],
): { toyPrices: ToyPatternPrices; changed: string[] } {
  const id = String(toyId || '').trim()
  if (!id || !patternIds.length) {
    return { toyPrices: toyPrices || {}, changed: [] }
  }
  const entries = patternIds.map((pid) => ({
    id: pid,
    price: patternToyPrice(pid, basePrices, toyPrices, id),
  }))
  const unique = ensureUniquePriceSheet(entries)
  const next: ToyPatternPrices = { ...(toyPrices || {}) }
  const row: PatternPrices = { ...(next[id] || {}) }
  const changed: string[] = []
  for (const pid of patternIds) {
    const target = unique[pid]
    if (target == null) continue
    const base = patternMenuPrice(pid, basePrices)
    const prev = patternToyPrice(pid, basePrices, toyPrices, id)
    if (!pricesEqual(target, prev)) changed.push(pid)
    if (pricesEqual(target, base)) delete row[pid]
    else row[pid] = target
  }
  if (Object.keys(row).length) next[id] = row
  else delete next[id]
  return { toyPrices: next, changed }
}

/** Repair a global pattern ladder and report which ids moved. */
export function repairPatternPriceUniqueness(
  prices: PatternPrices,
  patternIds?: string[],
): { prices: PatternPrices; changed: string[] } {
  const ids = patternIds?.length ? patternIds : PATTERNS.map((p) => p.id)
  const before = new Map(
    ids.map((id) => [id, patternMenuPrice(id, prices)] as const),
  )
  const next = ensureUniquePatternPriceMap(prices, ids)
  const changed = ids.filter((id) => !pricesEqual(before.get(id)!, next[id]!))
  return { prices: next, changed }
}

/** Repair every stored toy override sheet against the global ladder. */
export function ensureUniqueToyPatternPrices(
  basePrices: PatternPrices,
  toyPrices: ToyPatternPrices,
): ToyPatternPrices {
  let next = normalizeToyPatternPrices(toyPrices)
  for (const toyId of Object.keys(next)) {
    const patternIds = [
      ...new Set([
        ...Object.keys(next[toyId] || {}),
        ...PATTERNS.map((p) => p.id),
      ]),
    ]
    next = ensureUniqueEffectiveToySheet(
      basePrices,
      next,
      toyId,
      patternIds,
    ).toyPrices
  }
  return next
}

/** Count duplicate quantized prices on a sheet (0 = SKU-safe). */
export function countDuplicateSheetPrices(
  entries: Array<{ id: string; price: number }>,
  round: (n: number) => number = roundTipAmount,
): number {
  const seen = new Set<string>()
  let dups = 0
  for (const { price } of entries) {
    const key = priceBucketKey(round(price))
    if (seen.has(key)) dups++
    else seen.add(key)
  }
  return dups
}

/**
 * Rebuild all tip prices from a single "cheapest tip" amount,
 * stretching the longest pattern by the same duration ratio.
 */
export function ladderPricesFromBase(base: number): PatternPrices {
  const b = Math.max(0, Number(base) || 0)
  const floor = catalogShortestMs() || 1
  const top = catalogLongestMs()
  return ladderPricesFromRange(b, (top / floor) * b)
}

/**
 * Rebuild tip prices so the shortest pattern maps to `min` and the longest
 * maps to `max` (linear by duration). Colliding durations are auto-bumped
 * so every pattern keeps a unique SKU amount.
 *
 * Pass `duration` when scaling a tip-menu subset (one toy’s top-N) so Low/High
 * land on the cheapest/longest cards on that menu — not the full catalog.
 */
export function ladderPricesFromRange(
  min: number,
  max: number,
  duration?: { loMs: number; hiMs: number },
): PatternPrices {
  const lo = Math.max(0, Number(min) || 0)
  let hi = Math.max(0, Number(max) || 0)
  if (hi < lo) hi = lo
  const dLo = Math.max(0, Number(duration?.loMs ?? catalogShortestMs()) || 0)
  const dHi = Math.max(
    dLo,
    Number(duration?.hiMs ?? catalogLongestMs()) || dLo || 1,
  )
  const span = dHi - dLo
  const out: PatternPrices = {}
  for (const p of PATTERNS) {
    const ms = Math.max(0, patternDurationMs(p.id) || 0)
    if (span <= 0) {
      out[p.id] = roundTipAmount(lo)
      continue
    }
    const t = Math.min(1, Math.max(0, (ms - dLo) / span))
    out[p.id] = roundTipAmount(lo + t * (hi - lo))
  }
  return ensureUniquePatternPriceMap(out)
}

/** Duration floor/ceiling for a tip-menu pattern set (ms). */
export function durationBoundsForPatterns(
  patterns: { id: string }[],
): { loMs: number; hiMs: number } {
  let lo = Infinity
  let hi = 0
  for (const p of patterns) {
    const ms = patternDurationMs(p.id as PatternId)
    if (!Number.isFinite(ms) || ms <= 0) continue
    if (ms < lo) lo = ms
    if (ms > hi) hi = ms
  }
  if (!Number.isFinite(lo) || lo <= 0) {
    return { loMs: catalogShortestMs(), hiMs: catalogLongestMs() }
  }
  return { loMs: lo, hiMs: Math.max(lo, hi) }
}

/** USD tip for one pattern across a duration span (Low → High). */
export function usdTargetAcrossDuration(
  patternId: string,
  usdLo: number,
  usdHi: number,
  duration?: { loMs: number; hiMs: number },
): number {
  const lo = Math.max(0, Number(usdLo) || 0)
  const hi = Math.max(lo, Number(usdHi) || 0)
  const dLo = Math.max(0, Number(duration?.loMs ?? catalogShortestMs()) || 0)
  const dHi = Math.max(
    dLo,
    Number(duration?.hiMs ?? catalogLongestMs()) || dLo || 1,
  )
  const span = dHi - dLo
  if (span <= 0) return roundUsdTarget(lo)
  const ms = Math.max(0, patternDurationMs(patternId as PatternId))
  const t = Math.min(1, Math.max(0, (ms - dLo) / span))
  return roundUsdTarget(lo + t * (hi - lo))
}

/**
 * Duration-based USD targets for a menu subset, auto-bumped so no two
 * patterns on the same sheet share a SKU amount.
 */
export function uniqueUsdTargetsForPatterns(
  patternIds: string[],
  usdLo: number,
  usdHi: number,
  duration?: { loMs: number; hiMs: number },
): Record<string, number> {
  if (!patternIds.length) return {}
  return ensureUniquePriceSheet(
    patternIds.map((id) => ({
      id,
      price: usdTargetAcrossDuration(id, usdLo, usdHi, duration),
    })),
    {
      round: roundUsdTarget,
      step: usdTargetStep,
      tieBreak: patternTieBreak,
    },
  )
}

/** Apply SKU-unique token amounts to rows sharing one toy+coin sheet. */
export function applyUniqueSkuAmounts<
  T extends { id: string; amount: number },
>(rows: T[]): T[] {
  if (rows.length < 2) return rows
  const unique = ensureUniquePriceSheet(
    rows.map((row) => ({ id: row.id, price: row.amount })),
  )
  return rows.map((row) => ({
    ...row,
    amount: unique[row.id] ?? row.amount,
  }))
}

/** Current cheapest price on the live menu (for the scale field). */
export function menuBaseFromPrices(prices: PatternPrices): number {
  let min = Infinity
  for (const p of PATTERNS) {
    const n = patternMenuPrice(p.id, prices)
    if (Number.isFinite(n) && n >= 0 && n < min) min = n
  }
  return Number.isFinite(min) ? min : catalogBasePrice()
}

/** Current most expensive price on the live menu (for the scale field). */
export function menuTopFromPrices(prices: PatternPrices): number {
  let max = 0
  for (const p of PATTERNS) {
    const n = patternMenuPrice(p.id, prices)
    if (Number.isFinite(n) && n > max) max = n
  }
  return max > 0 ? max : catalogTopPrice()
}

export function normalizePatternPrices(raw: unknown): PatternPrices {
  const base = defaultPatternPrices()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return ensureUniquePatternPriceMap(base)
  }
  for (const p of PATTERNS) {
    const v = Number((raw as Record<string, unknown>)[p.id])
    if (Number.isFinite(v) && v >= 0) base[p.id] = v
  }
  return ensureUniquePatternPriceMap(base)
}

/** Only stored overrides (not full catalogs per toy). */
export function normalizeToyPatternPrices(raw: unknown): ToyPatternPrices {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: ToyPatternPrices = {}
  for (const [toyId, row] of Object.entries(raw as Record<string, unknown>)) {
    const id = String(toyId || '').trim()
    if (!id || !row || typeof row !== 'object' || Array.isArray(row)) continue
    const prices: PatternPrices = {}
    for (const [pid, val] of Object.entries(row as Record<string, unknown>)) {
      const n = Number(val)
      if (pid && Number.isFinite(n) && n >= 0) prices[pid] = n
    }
    if (Object.keys(prices).length) out[id] = prices
  }
  return out
}

export function defaultPatternRatings(): PatternRatings {
  const out: PatternRatings = {}
  for (const p of PATTERNS) out[p.id] = 0
  return out
}

export function normalizePatternRatings(raw: unknown): PatternRatings {
  const base = defaultPatternRatings()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base
  for (const p of PATTERNS) {
    const v = Number((raw as Record<string, unknown>)[p.id])
    if (Number.isFinite(v)) base[p.id] = Math.min(5, Math.max(0, Math.round(v)))
  }
  return base
}

export function patternRating(
  id: string,
  ratings: PatternRatings,
): number {
  const v = Number(ratings[id])
  if (!Number.isFinite(v)) return 0
  return Math.min(5, Math.max(0, Math.round(v)))
}

/** One-shot migration: old package list â†’ pattern prices. */
export function pricesFromLegacyTiers(raw: unknown): PatternPrices | null {
  if (!Array.isArray(raw) || !raw.length) return null
  const base = defaultPatternPrices()
  let any = false
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue
    const t = row as Record<string, unknown>
    const pattern = typeof t.pattern === 'string' ? t.pattern : ''
    const amount = Number(t.amount)
    if (isPatternId(pattern) && Number.isFinite(amount) && amount >= 0) {
      base[pattern] = amount
      any = true
    }
  }
  return any ? base : null
}

export function patternMenuPrice(
  id: string,
  prices: PatternPrices,
): number {
  const v = Number(prices[id])
  if (Number.isFinite(v) && v >= 0) return v
  return PATTERNS.find((x) => x.id === id)?.price ?? 0
}

/**
 * Effective tip price for a pattern on a specific toy.
 * Falls back to global patternPrices when that toy has no override.
 */
export function patternToyPrice(
  patternId: string,
  basePrices: PatternPrices,
  toyPrices?: ToyPatternPrices | null,
  toyId?: string | null,
): number {
  if (toyId && toyPrices) {
    const v = Number(toyPrices[toyId]?.[patternId])
    if (Number.isFinite(v) && v >= 0) return v
  }
  return patternMenuPrice(patternId, basePrices)
}

export function setToyPatternPrice(
  map: ToyPatternPrices,
  toyId: string,
  patternId: string,
  price: number,
): ToyPatternPrices {
  const id = String(toyId || '').trim()
  if (!id) return map
  const n = Math.max(0, Number(price) || 0)
  const next: ToyPatternPrices = { ...map }
  next[id] = { ...(next[id] || {}), [patternId]: n }
  return next
}

/** Replace one toy’s full tip ladder (used by Scale menu on a toy tab). */
export function setToyPatternLadder(
  map: ToyPatternPrices,
  toyId: string,
  prices: PatternPrices,
): ToyPatternPrices {
  const id = String(toyId || '').trim()
  if (!id) return map
  return { ...map, [id]: { ...prices } }
}

export function normalizeDisabledPatterns(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const id of raw) {
    if (typeof id === 'string' && isPatternId(id) && !out.includes(id)) {
      out.push(id)
    }
  }
  return out
}

/** Patterns highlighted on the exported tip menu card. */
export function normalizeFeaturedPatterns(raw: unknown): string[] {
  return normalizeDisabledPatterns(raw)
}

export function isPatternFeatured(
  id: string,
  featured: string[] | Set<string>,
): boolean {
  if (Array.isArray(featured)) return featured.includes(id)
  return featured.has(id)
}

export function isPatternEnabled(
  id: string,
  disabled: string[] | Set<string>,
): boolean {
  if (Array.isArray(disabled)) return !disabled.includes(id)
  return !disabled.has(id)
}

export function enabledPatterns(disabled: string[]) {
  const set = new Set(disabled)
  return PATTERNS.filter((p) => !set.has(p.id))
}

/**
 * Fresh installs ship this many patterns on the tip menu (shortest / featured
 * first). Operators can add more from Pattern catalog — there is no hard max.
 */
