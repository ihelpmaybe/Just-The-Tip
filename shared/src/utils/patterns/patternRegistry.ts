/**
 * Vibration patterns from chain-haptic/src/menu.mjs (MENU).
 * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs
 */

import {
  inferPatternNeeds,
  normalizeNeeds,
  type ChannelNeed,
} from '../patternFit'
import type { PatternDef, PatternId } from './patternTypes'
import {
  normalizeMotorStrengths,
  normalizeStepMotors,
} from './patternMotor'
import { CATALOG_IDS, CATALOG_PATTERNS_ALL } from './patternCatalogAll'

/** Live catalog = built-ins (maybe overridden) + customs. */
export let PATTERNS: PatternDef[] = CATALOG_PATTERNS_ALL.map((p) => ({
  ...p,
  strengths: p.strengths.slice(),
  stepMotors: p.stepMotors ? [...p.stepMotors] : undefined,
  // Built-ins declare needs explicitly; never auto-infer vibe catalog blurbs.
  needs: p.needs ? [...p.needs] : [],
  forProducts: p.forProducts ? [...p.forProducts] : undefined,
}))

export let PATTERN_IDS = PATTERNS.map((x) => x.id)
let byId = new Map(PATTERNS.map((x) => [x.id, x]))
export function isCatalogPattern(id: string): boolean {
  return CATALOG_IDS.has(id)
}

export function isCustomPattern(id: string): boolean {
  return id.startsWith('u_') || (!CATALOG_IDS.has(id) && byId.has(id))
}

export function getCatalogPattern(id: string): PatternDef | undefined {
  return CATALOG_PATTERNS_ALL.find((p) => p.id === id)
}

export function patternNeeds(p: PatternDef): ChannelNeed[] {
  // Explicit needs array (including []) wins — empty means vibe-only.
  if (Array.isArray(p.needs)) return normalizeNeeds(p.needs)
  return normalizeNeeds(inferPatternNeeds(p))
}

export function patternIsModified(
  id: string,
  overrides: Record<string, PatternDef>,
  customs: PatternDef[],
): boolean {
  if (isCatalogPattern(id)) return !!overrides[id]
  return customs.some((c) => c.id === id)
}

export function newCustomPatternId(): string {
  return `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}
/**
 * Rebuild live PATTERNS from built-in catalog + user custom + catalog overrides.
 */
export function rebuildPatterns(
  customs: PatternDef[] = [],
  overrides: Record<string, PatternDef> = {},
) {
  const next: PatternDef[] = []
  for (const c of CATALOG_PATTERNS_ALL) {
    const o = overrides[c.id]
    const base: PatternDef = o
      ? {
          ...o,
          id: c.id,
          // Keep stock product affinity unless the override sets its own.
          forProducts: o.forProducts?.length
            ? [...o.forProducts]
            : c.forProducts
              ? [...c.forProducts]
              : undefined,
        }
      : {
          ...c,
          strengths: c.strengths.slice(),
          stepMotors: c.stepMotors ? [...c.stepMotors] : undefined,
          motorStrengths: c.motorStrengths?.map((lane) => lane.slice()),
          needs: c.needs ? [...c.needs] : undefined,
          forProducts: c.forProducts ? [...c.forProducts] : undefined,
        }
    if (!Array.isArray(base.needs)) {
      const inferred = inferPatternNeeds(base)
      if (inferred.length) base.needs = inferred
    }
    const sm = normalizeStepMotors(base.stepMotors, base.strengths.length)
    if (sm) base.stepMotors = sm
    else delete base.stepMotors
    const ms = normalizeMotorStrengths(
      base.motorStrengths,
      base.strengths.length,
    )
    if (ms) base.motorStrengths = ms
    else delete base.motorStrengths
    next.push(base)
  }
  for (const c of customs) {
    if (CATALOG_IDS.has(c.id)) continue
    const row: PatternDef = {
      ...c,
      strengths: c.strengths.slice(),
      stepMotors: c.stepMotors ? [...c.stepMotors] : undefined,
      motorStrengths: c.motorStrengths?.map((lane) => lane.slice()),
      needs: c.needs ? [...c.needs] : undefined,
    }
    if (!Array.isArray(row.needs)) {
      const inferred = inferPatternNeeds(row)
      if (inferred.length) row.needs = inferred
    }
    const sm = normalizeStepMotors(row.stepMotors, row.strengths.length)
    if (sm) row.stepMotors = sm
    else delete row.stepMotors
    const ms = normalizeMotorStrengths(row.motorStrengths, row.strengths.length)
    if (ms) row.motorStrengths = ms
    else delete row.motorStrengths
    next.push(row)
  }
  PATTERNS = next
  PATTERN_IDS = PATTERNS.map((x) => x.id)
  byId = new Map(PATTERNS.map((x) => [x.id, x]))
}

export function getPattern(id: unknown): PatternDef | undefined {
  if (typeof id !== 'string') return undefined
  return byId.get(id)
}

export function isPatternId(v: unknown): v is PatternId {
  return typeof v === 'string' && byId.has(v)
}

export function patternLabel(id: PatternId): string {
  return getPattern(id)?.name ?? id
}
