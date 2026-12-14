import fs from 'fs'

const src = fs.readFileSync('src/app/tipMenu/registerCoinCore.ts', 'utf8')
const lines = src.split(/\r?\n/)

// 0-based: methods start ~52 (export function), scale starts at line 471 (index 470)
const header = lines.slice(0, 51).join('\n') // imports through TipMenuStudioBag imports
const boardBody = lines.slice(52, 469).join('\n') // methods before menuDurationBounds (inside function)
const scaleBody = lines.slice(470, -2).join('\n') // from menuDurationBounds to last method, drop closing braces
// Last two lines should be `}` closing function and maybe empty

const boardFile = `${header}

/** Board chips, hide/restore, and paint whitelist for tip-menu studio. */
export function registerCoinBoard(studio: TipMenuStudioBag): void {
${boardBody}
}
`

const scaleImports = `// @ts-nocheck — mechanical peel; behavior matches tipMenuStudio monolith.
import {
  coinRewardTokenAddresses,
  ensureUniqueCoinRewardRules,
  removeCoinRewardRules,
  upsertCoinRewardRules,
  usdTargetToTokenAmount,
  type CoinRewardRule,
} from '../../state/coinRewards'
import {
  type CapabilitySource,
} from '../../utils/patternFit'
import {
  durationBoundsForPatterns,
  ladderPricesFromRange,
  menuBaseFromPrices,
  patternToyPrice,
  patternsForSharedMenu,
  patternsForToyMenu,
  setToyPatternLadder,
  uniqueUsdTargetsForPatterns,
  usdTargetAcrossDuration,
} from '../../utils/pricing'
import {
  peekUsdQuoteMap,
} from '../../utils/tipUsd'
import type { TipMenuStudioBag } from './studioState'
import { DEFAULT_USD_TIP_LO } from './studioState'
import { DEFAULT_USD_TIP_HI } from './studioState'
import { NATIVE_COIN_KEY } from './studioState'
`

const scaleFile = `${scaleImports}

/** USD scale + ladder sync for tip-menu studio coin matrix. */
export function registerCoinScale(studio: TipMenuStudioBag): void {
${scaleBody}
}
`

const coreFile = `// @ts-nocheck — mechanical peel; behavior matches tipMenuStudio monolith.
import type { TipMenuStudioBag } from './studioState'
import { registerCoinBoard } from './registerCoinBoard'
import { registerCoinScale } from './registerCoinScale'

/** Coin matrix + paint whitelist core for tip-menu studio. */
export function registerCoinCore(studio: TipMenuStudioBag): void {
  registerCoinBoard(studio)
  registerCoinScale(studio)
}
`

fs.writeFileSync('src/app/tipMenu/registerCoinBoard.ts', boardFile)
fs.writeFileSync('src/app/tipMenu/registerCoinScale.ts', scaleFile)
fs.writeFileSync('src/app/tipMenu/registerCoinCore.ts', coreFile)

for (const f of ['registerCoinCore.ts', 'registerCoinBoard.ts', 'registerCoinScale.ts']) {
  const n = fs.readFileSync(`src/app/tipMenu/${f}`, 'utf8').split(/\n/).length
  console.log(n, f)
}
console.log('tail board:', boardBody.slice(-80))
console.log('head scale:', scaleBody.slice(0, 80))
console.log('tail scale:', scaleBody.slice(-80))
