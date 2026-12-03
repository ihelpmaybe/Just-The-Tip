/**
 * Vibration patterns from chain-haptic/src/menu.mjs (MENU).
 * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs
 */

import type { StepMotorCode } from './patternTypes'

/** Build L/R alternating codes matching a strengths length. */
export function alternateStepMotors(
  length: number,
  start: StepMotorCode = 1,
): StepMotorCode[] {
  const n = Math.max(0, Math.min(32, Math.round(length) || 0))
  const out: StepMotorCode[] = []
  let side: StepMotorCode = start === 2 ? 2 : 1
  for (let i = 0; i < n; i++) {
    out.push(side)
    side = side === 1 ? 2 : 1
  }
  return out
}

export function normalizeStepMotors(
  raw: unknown,
  length: number,
): StepMotorCode[] | undefined {
  const n = Math.max(0, Math.min(32, Math.round(length) || 0))
  if (!n || !Array.isArray(raw)) return undefined
  const out: StepMotorCode[] = []
  for (let i = 0; i < n; i++) {
    const c = Math.round(Number(raw[i]) || 0)
    if (c === 1 || c === 2 || c === 3) out.push(c)
    else out.push(0)
  }
  if (out.every((c) => c === 0)) return undefined
  return out
}

export function normalizeMotorStrengths(
  raw: unknown,
  length: number,
): number[][] | undefined {
  const n = Math.max(0, Math.min(32, Math.round(length) || 0))
  if (!n || !Array.isArray(raw)) return undefined
  const lanes: number[][] = []
  for (const laneRaw of raw.slice(0, 3)) {
    if (!Array.isArray(laneRaw)) continue
    const lane: number[] = []
    for (let i = 0; i < n; i++) {
      lane.push(Math.max(0, Math.min(8, Math.round(Number(laneRaw[i]) || 0))))
    }
    lanes.push(lane)
  }
  if (lanes.length < 2) return undefined
  if (lanes.every((lane) => lane.every((v) => v === 0))) return undefined
  return lanes
}

/**
 * Strength lane per motor, 0–8.
 * Uses motorStrengths when the pattern carries independent lanes, otherwise
 * spreads strengths across motors and gates each step with stepMotors.
 */
export function patternMotorLanes(
  p: {
    strengths: number[]
    intensity?: number
    stepMotors?: number[]
    motorStrengths?: number[][]
  },
  motorCount: number,
): number[][] {
  const n = Math.max(1, Math.min(3, Math.round(Number(motorCount) || 1)))
  let steps = (p.strengths || []).map((v) => Number(v) || 0)
  if (!steps.length) {
    const i = Math.max(1, Math.min(8, Number(p.intensity) || 4))
    steps = [0, i, i, 0]
  }
  if (n <= 1) return [steps]

  const stored = p.motorStrengths
  if (stored?.length) {
    return Array.from({ length: n }, (_, m) => {
      const lane = stored[m] || stored[stored.length - 1] || steps
      return steps.map((_, i) =>
        Math.max(0, Math.min(8, Math.round(Number(lane[i]) || 0))),
      )
    })
  }

  const codes = p.stepMotors || []
  return Array.from({ length: n }, (_, m) =>
    steps.map((v, i) => {
      const code = Math.round(Number(codes[i]) || 0)
      return code === 0 || code === m + 1 ? v : 0
    }),
  )
}

/** Step code → 1-based motor list; undefined = all motors. */
export function stepMotorToMask(code: number | undefined): number[] | undefined {
  const c = Math.round(Number(code) || 0)
  if (c === 1) return [1]
  if (c === 2) return [2]
  if (c === 3) return [3]
  return undefined
}

/**
 * Intersect toy lock + pattern step masks.
 * undefined = unrestricted (all motors).
 * [] = silence (no motors left after intersect).
 */
export function combineMotorMasks(
  ...masks: (number[] | undefined | null)[]
): number[] | undefined {
  let current: number[] | null = null
  for (const m of masks) {
    if (!m || !m.length) continue
    const clean = [
      ...new Set(
        m
          .map((x) => Math.round(Number(x)))
          .filter((x) => x >= 1 && x <= 3),
      ),
    ].sort()
    if (!clean.length) continue
    if (current == null) {
      current = clean
      continue
    }
    const set = new Set(clean)
    current = current.filter((x) => set.has(x))
    if (!current.length) return []
  }
  return current == null ? undefined : current
}
