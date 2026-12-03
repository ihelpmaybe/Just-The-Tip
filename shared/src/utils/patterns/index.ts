/**
 * Vibration patterns from chain-haptic/src/menu.mjs (MENU).
 * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs
 */

export type {
  PatternKind,
  StepMotorCode,
  PatternDef,
  PatternId,
} from './patternTypes'

export type { PatternDuplicateHit } from './patternNormalize'
export type { PatternSegment } from './patternPlayback'

export {
  alternateStepMotors,
  normalizeStepMotors,
  normalizeMotorStrengths,
  patternMotorLanes,
  stepMotorToMask,
  combineMotorMasks,
} from './patternMotor'

export {
  CATALOG_PATTERNS,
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
  CATALOG_PATTERNS_ALL,
  CATALOG_IDS,
} from './patternCatalogAll'

export {
  PATTERNS,
  PATTERN_IDS,
  isCatalogPattern,
  isCustomPattern,
  getCatalogPattern,
  patternNeeds,
  patternIsModified,
  newCustomPatternId,
  rebuildPatterns,
  getPattern,
  isPatternId,
  patternLabel,
} from './patternRegistry'

export {
  findPatternDuplicate,
  normalizePatternDef,
  normalizePatternDefList,
  normalizePatternOverrides,
} from './patternNormalize'

export {
  expandPattern,
  patternDurationMs,
  patternPeak01,
  patternTags,
} from './patternPlayback'
