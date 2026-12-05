/**
 * Vibration patterns from chain-haptic/src/menu.mjs (MENU).
 * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs
 * Split by tag for maintainability (god peel).
 */

import type { PatternDef } from './patternTypes'
import { CATALOG_HOT_PATTERNS } from './catalogCore_hot'
import { CATALOG_LEGEND_PATTERNS } from './catalogCore_legend'
import { CATALOG_LIGHT_PATTERNS } from './catalogCore_light'
import { CATALOG_MEDIUM_PATTERNS } from './catalogCore_medium'
import { CATALOG_SCIENCE_PATTERNS } from './catalogCore_science'
import { CATALOG_WILD_PATTERNS } from './catalogCore_wild'

export { CATALOG_HOT_PATTERNS } from './catalogCore_hot'
export { CATALOG_LEGEND_PATTERNS } from './catalogCore_legend'
export { CATALOG_LIGHT_PATTERNS } from './catalogCore_light'
export { CATALOG_MEDIUM_PATTERNS } from './catalogCore_medium'
export { CATALOG_SCIENCE_PATTERNS } from './catalogCore_science'
export { CATALOG_WILD_PATTERNS } from './catalogCore_wild'

export const CATALOG_PATTERNS: PatternDef[] = [
  ...CATALOG_HOT_PATTERNS,
  ...CATALOG_LEGEND_PATTERNS,
  ...CATALOG_LIGHT_PATTERNS,
  ...CATALOG_MEDIUM_PATTERNS,
  ...CATALOG_SCIENCE_PATTERNS,
  ...CATALOG_WILD_PATTERNS,
]
