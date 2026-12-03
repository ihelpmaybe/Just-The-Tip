import { patternDurationMs, type PatternId } from '../patterns'
import { patternsForToyMenu } from './menuRank'
import type {
  BuzzPlan,
  PatternPrices,
  PlanBuzzOptions,
  ResolveSkuOpts,
} from './types'
import {
  enabledPatterns,
  patternMenuPrice,
  patternToyPrice,
  pricesEqual,
  roundTipAmount,
  skuTruncationStep,
} from './sheet'

/** Fair pick when several toys share the same ladder step. */
let tipPlanRr = 0

/** Reset rotation (tests / long-running hosts). */
export function resetTipPlanRr(): void {
  tipPlanRr = 0
}

function snapSlack(sku: number, tip: number): number {
  return Math.max(1, Math.abs(sku), Math.abs(tip)) * 1e-9
}

/**
 * Map a paid amount onto listed SKU prices.
 * Exact match only — mid-interval tips do not unlock a lower rung.
 * Some wallets truncate the last display digit and send a hair under the QR:
 *  1. Exact listed SKU.
 *  2. Else snap up to the next SKU when the shortfall is one truncation unit
 *     and still above the previous SKU (never alias a neighbor).
 *  3. Else miss (null).
 */
export function resolveSkuPrice(
  amount: number,
  listed: Iterable<number>,
  opts?: ResolveSkuOpts,
): number | null {
  const round = opts?.round ?? roundTipAmount
  const trunc = opts?.truncationStep ?? skuTruncationStep
  const tip = Number(amount)
  if (!Number.isFinite(tip) || tip < 0) return null

  const prices = [
    ...new Set(
      [...listed]
        .map((n) => round(Number(n)))
        .filter((n) => Number.isFinite(n) && n >= 0),
    ),
  ].sort((a, b) => a - b)
  if (!prices.length) return null

  const exact = prices.find((p) => pricesEqual(p, tip))
  if (exact != null) return exact

  const above = prices.find((p) => p > tip)
  if (above != null) {
    const prevIdx = prices.indexOf(above) - 1
    const prev = prevIdx >= 0 ? prices[prevIdx]! : null
    const gap = prev != null ? above - prev : Infinity
    const win = Math.min(
      trunc(above),
      Number.isFinite(gap) ? gap / 2 : trunc(above),
    )
    if (win > 0 && above - tip <= win + snapSlack(above, tip)) return above
  }

  return null
}

/**
 * At one ladder price, keep one pattern per toy so N toys round-robin
 * evenly when each has many menu rows at the same amount.
 */
function onePatternPerToy<
  T extends { toyId: string; pattern: string; name: string },
>(cands: T[]): T[] {
  const byToy = new Map<string, T>()
  for (const c of cands) {
    const prev = byToy.get(c.toyId)
    if (
      !prev ||
      c.pattern.localeCompare(prev.pattern) < 0 ||
      (c.pattern === prev.pattern && c.name.localeCompare(prev.name) < 0)
    ) {
      byToy.set(c.toyId, c)
    }
  }
  return [...byToy.values()].sort((a, b) => a.toyId.localeCompare(b.toyId))
}

/**
 * Tip amount → menu ladder (prices are SKUs):
 *  1. Exact listed price.
 *  2. Else snap up when a wallet truncated the last digit of the next SKU.
 *  3. Else miss (no floor / next-lower unlock).
 * Multiple toys: evaluate every (pattern, toy) price, pick that step, then
 * round-robin among toys offering it. Live tips use planBuzzEachToy so every
 * buzz-on toy can play at once; this helper still returns one pick.
 */
export function planBuzz(
  amount: number,
  prices: PatternPrices,
  disabled: string[] = [],
  opts?: PlanBuzzOptions,
): BuzzPlan | null {
  const pool = enabledPatterns(disabled)
  if (!pool.length) return null
  const tip = Number(amount)
  if (!Number.isFinite(tip) || tip < 0) return null

  const toys = (opts?.toys || []).filter((t) => {
    if (!t.id) return false
    if (opts?.disabledToys?.includes(t.id)) return false
    if (t.connected === false) return false
    return true
  })

  if (toys.length) {
    type Cand = {
      pattern: PatternId
      name: string
      price: number
      toyId: string
      toyLabel: string
    }
    const cands: Cand[] = []
    for (const toy of toys) {
      const toyLabel =
        String(toy.name || toy.toyType || toy.id || 'toy').trim() || toy.id!
      const menu = patternsForToyMenu(toy, {
        disabled,
        featured: opts?.featured,
        includeDisabled: false,
      })
      for (const p of menu) {
        const price = patternToyPrice(
          p.id,
          prices,
          opts?.toyPrices,
          toy.id,
        )
        cands.push({
          pattern: p.id,
          name: p.name,
          price,
          toyId: toy.id!,
          toyLabel,
        })
      }
    }
    if (!cands.length) return null

    const matched = resolveSkuPrice(
      tip,
      cands.map((c) => c.price),
    )
    if (matched == null) return null
    const tier = cands.filter((c) => pricesEqual(c.price, matched))
    if (!tier.length) return null

    const field = onePatternPerToy(tier)
    const pick = field[tipPlanRr % field.length]!
    tipPlanRr = (tipPlanRr + 1) % 1_000_000
    return {
      intensity: 1,
      durationMs: patternDurationMs(pick.pattern),
      pattern: pick.pattern,
      toyId: pick.toyId,
      price: pick.price,
      label: `${pick.name} · ${pick.toyLabel}`,
    }
  }

  const ranked = pool.map((p) => ({
    id: p.id,
    name: p.name,
    price: patternMenuPrice(p.id, prices),
  }))
  const matched = resolveSkuPrice(
    tip,
    ranked.map((p) => p.price),
  )
  if (matched == null) return null
  const tier = ranked.filter((p) => pricesEqual(p.price, matched))
  if (!tier.length) return null
  tier.sort((a, b) => a.id.localeCompare(b.id))
  const pick = tier[tipPlanRr % tier.length]!
  tipPlanRr = (tipPlanRr + 1) % 1_000_000
  return {
    intensity: 1,
    durationMs: patternDurationMs(pick.id),
    pattern: pick.id,
    price: pick.price,
    label: pick.name,
  }
}

/**
 * One tip → one plan per buzz-on toy (that toy's own price sheet).
 * Toys that cannot offer any on-menu rung for the amount are skipped.
 */
export function planBuzzEachToy(
  amount: number,
  prices: PatternPrices,
  disabled: string[] = [],
  opts?: PlanBuzzOptions,
): BuzzPlan[] {
  const toys = (opts?.toys || []).filter((t) => {
    if (!t.id) return false
    if (opts?.disabledToys?.includes(t.id)) return false
    if (t.connected === false) return false
    return true
  })
  if (!toys.length) {
    const one = planBuzz(amount, prices, disabled, opts)
    return one ? [one] : []
  }
  const out: BuzzPlan[] = []
  for (const toy of toys) {
    const plan = planBuzz(amount, prices, disabled, { ...opts, toys: [toy] })
    if (plan) out.push(plan)
  }
  return out
}
