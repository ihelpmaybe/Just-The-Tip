/**
 * Vibration patterns from chain-haptic/src/menu.mjs (MENU).
 * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs
 */

import {
  inferPatternNeeds,
  normalizeNeeds,
  productToken,
} from '../patternFit'
import type { PatternDef, PatternKind } from './patternTypes'
import {
  normalizeMotorStrengths,
  normalizeStepMotors,
} from './patternMotor'
import { CATALOG_IDS } from './patternCatalogAll'
import { PATTERNS } from './patternRegistry'

function normalizePatternNameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

function patternWaveKey(p: {
  strengths: number[]
  intervalMs: number
  stepMotors?: number[]
  motorStrengths?: number[][]
  needs?: string[]
}): string {
  const strengths = (p.strengths || [])
    .map((n) => Math.max(0, Math.min(8, Math.round(Number(n) || 0))))
    .join(',')
  const interval = Math.max(80, Math.min(2000, Math.round(Number(p.intervalMs) || 400)))
  const motors = (p.stepMotors || []).map((n) => Math.round(Number(n) || 0)).join(',')
  const lanes = (p.motorStrengths || [])
    .map((lane) =>
      (lane || [])
        .map((n) => Math.max(0, Math.min(8, Math.round(Number(n) || 0))))
        .join('.'),
    )
    .join('|')
  const needs = [...(p.needs || [])].map(String).sort().join('+')
  return `${interval};${strengths};${motors};${lanes};${needs}`
}

export type PatternDuplicateHit = {
  id: string
  name: string
  reason: 'name' | 'wave'
}

/** Find an existing live pattern that collides on name or waveform. */
export function findPatternDuplicate(
  candidate: {
    name: string
    strengths: number[]
    intervalMs: number
    stepMotors?: number[]
    motorStrengths?: number[][]
    needs?: string[]
  },
  opts?: { excludeId?: string },
): PatternDuplicateHit | null {
  const exclude = (opts?.excludeId || '').trim()
  const nameKey = normalizePatternNameKey(candidate.name)
  const waveKey = patternWaveKey(candidate)
  if (!nameKey && !waveKey) return null

  for (const p of PATTERNS) {
    if (!p?.id || p.id === exclude) continue
    if (nameKey && normalizePatternNameKey(p.name) === nameKey) {
      return { id: p.id, name: p.name, reason: 'name' }
    }
  }
  for (const p of PATTERNS) {
    if (!p?.id || p.id === exclude) continue
    if (patternWaveKey(p) === waveKey) {
      return { id: p.id, name: p.name, reason: 'wave' }
    }
  }
  return null
}

/** Sanitize and clamp a pattern def for storage / play. */
export function normalizePatternDef(
  raw: Partial<PatternDef> | null | undefined,
  idFallback?: string,
): PatternDef | null {
  if (!raw || typeof raw !== 'object') return null
  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 48)
      : idFallback || ''
  if (!id) return null
  const name =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 48)
      : 'Untitled'
  const blurb =
    typeof raw.blurb === 'string' ? raw.blurb.trim().slice(0, 120) : ''
  const tag =
    typeof raw.tag === 'string' && raw.tag.trim()
      ? raw.tag.trim().toLowerCase().slice(0, 24)
      : 'custom'
  const kind: PatternKind =
    raw.kind === 'preset' || raw.kind === 'pulse' || raw.kind === 'pattern'
      ? raw.kind
      : 'pattern'
  const intervalMs = Math.max(
    80,
    Math.min(2000, Math.round(Number(raw.intervalMs) || 400)),
  )
  let strengths = Array.isArray(raw.strengths)
    ? raw.strengths
        .map((n) => Math.max(0, Math.min(8, Math.round(Number(n) || 0))))
        .slice(0, 32)
    : []
  if (!strengths.length) strengths = [4, 4, 0]
  const price = Math.max(0, Number(raw.price) || 0)
  let timeSec = Math.max(0, Number(raw.timeSec) || 0)
  if (!timeSec) {
    timeSec = Math.max(1, Math.round((strengths.length * intervalMs) / 1000))
  }
  const out: PatternDef = {
    id,
    name,
    blurb,
    price,
    tag,
    kind,
    timeSec,
    intervalMs,
    strengths,
  }
  if (typeof raw.preset === 'string' && raw.preset.trim()) {
    out.preset = raw.preset.trim()
  }
  if (raw.intensity != null && Number.isFinite(Number(raw.intensity))) {
    out.intensity = Math.max(1, Math.min(8, Math.round(Number(raw.intensity))))
  }
  const stepMotors = normalizeStepMotors(raw.stepMotors, strengths.length)
  if (stepMotors) out.stepMotors = stepMotors
  const motorStrengths = normalizeMotorStrengths(
    raw.motorStrengths,
    strengths.length,
  )
  if (motorStrengths) out.motorStrengths = motorStrengths
  const needs = normalizeNeeds(raw.needs)
  if (Array.isArray(raw.needs)) out.needs = needs
  else {
    const inferred = inferPatternNeeds({ id, name, blurb })
    if (inferred.length) out.needs = inferred
  }
  if (Array.isArray(raw.forProducts)) {
    const forProducts = raw.forProducts
      .map((x) => productToken(String(x || '')))
      .filter(Boolean)
      .slice(0, 12)
    if (forProducts.length) out.forProducts = forProducts
  }
  return out
}

export function normalizePatternDefList(raw: unknown): PatternDef[] {
  if (!Array.isArray(raw)) return []
  const out: PatternDef[] = []
  const seen = new Set<string>()
  for (const row of raw) {
    const p = normalizePatternDef(row as Partial<PatternDef>)
    if (!p || seen.has(p.id) || CATALOG_IDS.has(p.id)) continue
    seen.add(p.id)
    out.push(p)
  }
  return out
}

export function normalizePatternOverrides(
  raw: unknown,
): Record<string, PatternDef> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, PatternDef> = {}
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!CATALOG_IDS.has(id)) continue
    const p = normalizePatternDef(v as Partial<PatternDef>, id)
    if (p) out[id] = { ...p, id }
  }
  return out
}
