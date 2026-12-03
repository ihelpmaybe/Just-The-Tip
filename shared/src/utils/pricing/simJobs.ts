import type { CapabilitySource } from '../patternFit'
import {
  enabledPatterns,
  patternMenuPrice,
  patternToyPrice,
} from './sheet'
import { patternsForToyMenu } from './menuRank'
import type { PatternPrices, SimTipJob, ToyPatternPrices } from './types'

type JobOpts = {
  prices: PatternPrices
  disabled?: string[]
  toyPrices?: ToyPatternPrices
  toys?: CapabilitySource[]
  minAmount?: number
  maxTips?: number
  featured?: string[]
}

/** Enabled fitting tips for each buzz-on toy (respects family: rotate â†’ Nora only). */
export function listSimTipJobs(opts: JobOpts): SimTipJob[] {
  const pool = enabledPatterns(opts.disabled || [])
  const floor = Math.max(0, Number(opts.minAmount) || 0)
  const targets = (opts.toys || []).filter((t) => t.id)
  const jobs: SimTipJob[] = []

  if (targets.length) {
    for (const toy of targets) {
      const toyLabel =
        String(toy.name || toy.toyType || toy.id || 'toy').trim() || toy.id!
      const menu = patternsForToyMenu(toy, {
        disabled: opts.disabled,
        featured: opts.featured,
        includeDisabled: false,
      })
      for (const p of menu) {
        const price = patternToyPrice(
          p.id,
          opts.prices,
          opts.toyPrices,
          toy.id,
        )
        if (!Number.isFinite(price) || price < 0 || price < floor) continue
        jobs.push({
          amount: price,
          pattern: p.id,
          name: p.name,
          price,
          toyId: toy.id!,
          toyLabel,
        })
      }
    }
    return jobs
  }

  // No linked toys â†’ sheet only (preview / pre-connect)
  for (const p of pool) {
    const price = patternMenuPrice(p.id, opts.prices)
    if (!Number.isFinite(price) || price < 0 || price < floor) continue
    jobs.push({
      amount: price,
      pattern: p.id,
      name: p.name,
      price,
      toyId: '',
      toyLabel: '',
    })
  }
  return jobs
}

/** One random job with even weight per toy (Nora not drowned by vibe catalog). */
export function sampleSimTipJob(opts: JobOpts): SimTipJob | null {
  const all = listSimTipJobs({ ...opts, minAmount: 0 })
  if (!all.length) return null
  const byToy = new Map<string, SimTipJob[]>()
  for (const j of all) {
    const k = j.toyId || '_'
    const row = byToy.get(k) || []
    row.push(j)
    byToy.set(k, row)
  }
  const toyKeys = [...byToy.keys()]
  const pickToy = toyKeys[Math.floor(Math.random() * toyKeys.length)]!
  const row = byToy.get(pickToy)!
  return row[Math.floor(Math.random() * row.length)]!
}

/**
 * Exactly one job per linked toy â€” Test must prove every toy responds,
 * including a second unit of the same model.
 */
export function testSimTipJobs(opts: JobOpts): SimTipJob[] {
  const all = listSimTipJobs({ ...opts, minAmount: 0 })
  if (!all.length) return []
  const byToy = new Map<string, SimTipJob[]>()
  for (const j of all) {
    const k = j.toyId || '_'
    const row = byToy.get(k) || []
    row.push(j)
    byToy.set(k, row)
  }
  const out: SimTipJob[] = []
  for (const row of byToy.values()) {
    out.push(row[Math.floor(Math.random() * row.length)]!)
  }
  return out
}

/**
 * Balanced spoof queue: walk each toy's patterns in round-robin so rotate
 * (Nora), multi (Gemini), and vibe all appear — not only vibes.
 */
export function ladderSimTipJobs(opts: JobOpts): SimTipJob[] {
  const maxTips = Math.max(1, Math.min(64, opts.maxTips ?? 32))
  const all = listSimTipJobs({ ...opts, minAmount: 0 })
  if (!all.length) return []

  const byToy = new Map<string, SimTipJob[]>()
  for (const j of all) {
    const k = j.toyId || '_'
    const row = byToy.get(k) || []
    row.push(j)
    byToy.set(k, row)
  }
  for (const row of byToy.values()) {
    // shuffle each toyâ€™s patterns so rotate lines arenâ€™t always last
    for (let i = row.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const t = row[i]!
      row[i] = row[j]!
      row[j] = t
    }
  }

  const keys = [...byToy.keys()].sort()
  const idxs = keys.map(() => 0)
  const out: SimTipJob[] = []
  let guard = 0
  while (out.length < maxTips && guard < maxTips * 16) {
    guard++
    let progressed = false
    for (let t = 0; t < keys.length; t++) {
      const row = byToy.get(keys[t]!)!
      const i = idxs[t]!
      if (i >= row.length) continue
      out.push(row[i]!)
      idxs[t] = i + 1
      progressed = true
      if (out.length >= maxTips) break
    }
    if (!progressed) break
  }
  return shuffleJobs(out)
}

function shuffleJobs<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = a[i]!
    a[i] = a[j]!
    a[j] = t
  }
  return a
}

/**
 * Unique menu tip amounts for the live ladder (enabled patterns that fit
 * the given toys â€” or the shared sheet when toys is empty).
 */
export function listLadderAmounts(
  prices: PatternPrices,
  minAmount: number,
  disabled: string[] = [],
  toyPrices?: ToyPatternPrices,
  toys?: CapabilitySource[],
): number[] {
  const jobs = listSimTipJobs({
    prices,
    minAmount,
    disabled,
    toyPrices,
    toys,
  })
  const uniq = new Map<string, number>()
  for (const j of jobs) {
    const k = String(Math.round(j.amount * 1e9) / 1e9)
    if (!uniq.has(k)) uniq.set(k, j.amount)
  }
  return [...uniq.values()].sort((a, b) => a - b)
}

/**
 * One tip amount for Simulate: even by toy first, then pattern on that toy.
 */
export function sampleTipAmount(
  prices: PatternPrices,
  minAmount: number,
  disabled: string[] = [],
  toyPrices?: ToyPatternPrices,
  toys?: CapabilitySource[],
): number {
  const job = sampleSimTipJob({
    prices,
    minAmount,
    disabled,
    toyPrices,
    toys,
  })
  if (job) return job.amount
  return Math.max(minAmount || 0, 1)
}

/**
 * Spoof amounts only (legacy). Prefer ladderSimTipJobs for Simulate.
 */
export function ladderSimulateAmounts(
  prices: PatternPrices,
  minAmount: number,
  disabled: string[] = [],
  toyPrices?: ToyPatternPrices,
  toys?: CapabilitySource[],
  maxTips = 32,
): number[] {
  return ladderSimTipJobs({
    prices,
    minAmount,
    disabled,
    toyPrices,
    toys,
    maxTips,
  }).map((j) => j.amount)
}
