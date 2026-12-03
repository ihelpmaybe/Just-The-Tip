/**
 * Vibration patterns from chain-haptic/src/menu.mjs (MENU).
 * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs
 */

import { applyHapticArchetypes } from '../patternArchetypes'
import type { PatternDef } from './patternTypes'
import { CATALOG_PATTERNS } from './catalogCore'
import {
  GEMINI_PUN_PATTERNS,
  GEMINI_SPLIT_PATTERNS,
  STABLECOIN_THRUST_PATTERNS,
  VIBE_PUN_PATTERNS,
  CRYPTO_PUN_PATTERNS,
  ROTATE_PUN_PATTERNS,
  ROMAN_STORM_PATTERNS,
  RICHARD_HEART_PATTERNS,
  GARY_GENSLER_PATTERNS,
  FEATURE_FOCUS_PATTERNS,
} from './catalogSpecialty'

export { CATALOG_PATTERNS }
export {
  GEMINI_PUN_PATTERNS,
  GEMINI_SPLIT_PATTERNS,
  STABLECOIN_THRUST_PATTERNS,
  VIBE_PUN_PATTERNS,
  CRYPTO_PUN_PATTERNS,
  ROTATE_PUN_PATTERNS,
  ROMAN_STORM_PATTERNS,
  RICHARD_HEART_PATTERNS,
  GARY_GENSLER_PATTERNS,
  FEATURE_FOCUS_PATTERNS,
}

/** Raw factory rows (metadata + legacy strengths); archetypes applied below. */
const RAW_CATALOG_PATTERNS_ALL: PatternDef[] = [
  ...CATALOG_PATTERNS,
  ...GEMINI_PUN_PATTERNS,
  ...GEMINI_SPLIT_PATTERNS,
  ...VIBE_PUN_PATTERNS,
  ...CRYPTO_PUN_PATTERNS,
  ...RICHARD_HEART_PATTERNS,
  ...GARY_GENSLER_PATTERNS,
  ...STABLECOIN_THRUST_PATTERNS,
  ...ROTATE_PUN_PATTERNS,
  ...ROMAN_STORM_PATTERNS,
  ...FEATURE_FOCUS_PATTERNS,
]

/** Built-in ids that can be reset to factory (haptic archetype waveforms). */
export const CATALOG_PATTERNS_ALL: PatternDef[] =
  applyHapticArchetypes(RAW_CATALOG_PATTERNS_ALL)

export const CATALOG_IDS = new Set(CATALOG_PATTERNS_ALL.map((x) => x.id))
