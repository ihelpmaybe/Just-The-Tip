import fs from 'node:fs'

const path = 'src/ui/patterns.ts'
const lines = fs.readFileSync(path, 'utf8').split(/\r?\n/)
const start = lines.findIndex((l) => l.startsWith('export function paintPatternList'))
if (start < 0) throw new Error('paintPatternList not found')
const head = lines.slice(0, start)
const fn = lines.slice(start)
const header = `/**
 * Tip-menu pattern grid painter (cards + per-toy columns).
 */
import {
  isCatalogPattern,
  isCustomPattern,
  PATTERNS,
  patternNeeds,
  type PatternDef,
  type PatternId,
} from '../utils/patterns'
import {
  patternFitsSelectedToys,
  toyChannels,
  type CapabilitySource,
} from '../utils/patternFit'
import { shortToyLabel } from '../utils/toySilhouettes'
import {
  patternRating,
  patternToyPrice,
  patternsForToyMenu,
  type MenuSort,
  type PatternPrices,
  type PatternRatings,
  type ToyPatternPrices,
} from '../utils/pricing'
import { tipAmountUsdTitle, multiCoinTipTitle, formatUsdApprox } from '../utils/tipUsd'
import { buildPatternSvg, vizMotorLanes } from './patternViz'
import { buildPatternStarRow } from './patterns'

function toyMotorCount(toy?: CapabilitySource): number {
  if (!toy) return 1
  const reported = Math.max(1, Math.min(3, Number(toy.motors) || 1))
  if (toyChannels(toy).has('multi')) return Math.max(reported, 2)
  return reported
}

`
fs.writeFileSync('src/ui/patternsList.ts', header + fn.join('\n') + '\n')
while (head.length && head[head.length - 1] === '') head.pop()
fs.writeFileSync(
  path,
  head.join('\n') + "\n\nexport { paintPatternList } from './patternsList'\n",
)
console.log('ok', { patterns: head.length, list: fn.length })
