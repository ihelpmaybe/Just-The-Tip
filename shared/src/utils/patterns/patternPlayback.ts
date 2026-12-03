/**
 * Vibration patterns from chain-haptic/src/menu.mjs (MENU).
 * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs
 */

import type { PatternId, StepMotorCode } from './patternTypes'
import { stepMotorToMask } from './patternMotor'
import { getPattern, PATTERNS } from './patternRegistry'

export type PatternSegment = {
  /** 0–1 intensity for this slice */
  level: number
  ms: number
  /** 1-based motors for this step; omit = all (toy lock still applies) */
  motorMask?: number[]
  /**
   * Independent 0–1 level per motor (index 0 = M1) when the pattern runs
   * different lanes per motor. `level` stays the loudest lane for backends
   * that only take one number.
   */
  motorLevels?: number[]
}

/**
 * Expand catalog pattern into vibration segments.
 * @param peak01 peak scale 0–1 from tip package / feel curve
 * @param durationMs optional override length (tests trim/stretch)
 */
export function expandPattern(
  id: PatternId,
  peak01 = 1,
  durationMs?: number,
): PatternSegment[] {
  const item = getPattern(id)
  const peak = Math.min(1, Math.max(0.05, peak01))
  if (!item) {
    const total = Math.max(400, Math.round(durationMs ?? 2500))
    return [{ level: peak, ms: total }]
  }
  const iv = Math.max(80, Math.min(2000, item.intervalMs || 400))
  let steps = item.strengths.slice()
  if (!steps.length) steps = [4]
  let stepMotors = item.stepMotors ? [...item.stepMotors] : []
  let lanes = item.motorStrengths?.length
    ? item.motorStrengths.map((lane) => lane.slice())
    : []

  if (durationMs != null && durationMs > 0) {
    const want = Math.max(1, Math.round(durationMs / iv))
    if (want < steps.length) {
      steps = steps.slice(0, want)
      stepMotors = stepMotors.slice(0, want)
      lanes = lanes.map((lane) => lane.slice(0, want))
    } else if (want > steps.length) {
      const out: number[] = []
      const mo: StepMotorCode[] = []
      const laneOut: number[][] = lanes.map(() => [])
      while (out.length < want) {
        out.push(...steps)
        if (stepMotors.length) mo.push(...stepMotors)
        lanes.forEach((lane, li) => laneOut[li]!.push(...lane))
      }
      steps = out.slice(0, want)
      stepMotors = mo.slice(0, want)
      lanes = laneOut.map((lane) => lane.slice(0, want))
    }
  }

  return steps.map((s, i) => {
    const mask = stepMotorToMask(stepMotors[i])
    const level = (Math.max(0, Math.min(8, Number(s) || 0)) / 8) * peak
    if (lanes.length) {
      const motorLevels = lanes.map(
        (lane) => (Math.max(0, Math.min(8, Number(lane[i]) || 0)) / 8) * peak,
      )
      const seg: PatternSegment = {
        level: Math.max(level, ...motorLevels),
        ms: iv,
        motorLevels,
      }
      if (mask) seg.motorMask = mask
      return seg
    }
    const seg: PatternSegment = { level, ms: iv }
    if (mask) seg.motorMask = mask
    return seg
  })
}

export function patternDurationMs(id: PatternId): number {
  const item = getPattern(id)
  if (!item) return 2500
  if (item.timeSec > 0) return Math.round(item.timeSec * 1000)
  return expandPattern(id).reduce((a, s) => a + s.ms, 0)
}

export function patternPeak01(id: PatternId): number {
  const item = getPattern(id)
  if (!item?.strengths?.length) return 0.5
  return Math.max(...item.strengths.map(Number)) / 8
}

export function patternTags(): string[] {
  const tags = new Set(PATTERNS.map((p) => p.tag || 'other'))
  tags.add('custom')
  return [...tags]
}
