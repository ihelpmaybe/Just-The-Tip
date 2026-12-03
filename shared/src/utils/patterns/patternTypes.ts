/**
 * Vibration patterns from chain-haptic/src/menu.mjs (MENU).
 * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs
 */

import type { ChannelNeed } from '../patternFit'

export type PatternKind = 'pattern' | 'preset' | 'pulse'

/**
 * Per-step motor side for multi-motor toys (aligns with strengths[] index).
 * 0 = both / all motors · 1 = M1 (left) · 2 = M2 (right) · 3 = M3
 */
export type StepMotorCode = 0 | 1 | 2 | 3

export type PatternDef = {
  id: string
  name: string
  blurb: string
  /** Listed tip amount (native units) from chain-haptic */
  price: number
  tag: string
  kind: PatternKind
  timeSec: number
  intervalMs: number
  /** 0–8 strength strip */
  strengths: number[]
  /**
   * Optional motor side per strength step (same length as strengths).
   * Omit or all-zeros → both motors at every step.
   */
  stepMotors?: StepMotorCode[]
  /**
   * Independent 0–8 strength lanes, one per motor (lane 0 = M1, lane 1 = M2).
   * Each lane is the same length as strengths.
   * Omit → every motor follows strengths, gated by stepMotors.
   */
  motorStrengths?: number[][]
  /** Lovense named preset when kind is preset */
  preset?: string
  /** Absolute intensity 1–8 for simple pulses */
  intensity?: number
  /**
   * Extra device channels (family): empty → vibe catalog only.
   * thrust / rotate / air / multi → only matching toy families.
   */
  needs?: ChannelNeed[]
  /**
   * Optional product affinity (toy profile ids, e.g. `gemini`).
   * When set, the pattern only shows for those products so body-part /
   * brand puns do not leak onto unrelated toys.
   */
  forProducts?: string[]
}

export type PatternId = string

