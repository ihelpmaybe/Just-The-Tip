// @ts-nocheck — mechanical peel; behavior matches tipMenuStudio monolith.
import { isAddress } from 'viem'
import { CHAINS } from '../../chain/config'
import {
  resolveToyMaxVibe,
} from '../../state/settings'

import {
  coinRewardRulesForPattern,
  coinColorHue,
  coinPaintSkin,
  enabledCoinRewardRules,
  usdTargetToTokenAmount,
} from '../../state/coinRewards'

import {
  isRetiredTipPreset,
  isStableTipPreset,
  tokenDisplayLabel,
} from '../../state/tokens'

import {
  paintPatternList,
  fillMenuSortSelect,
  paintMenuToyTicks,
} from '../../ui/patterns'
import { shortToyLabel } from '../../utils/toySilhouettes'
import {
  type CapabilitySource,
} from '../../utils/patternFit'

import {
  patternLabel,
  PATTERNS,
} from '../../utils/patterns'

import {
  ensureUniqueEffectiveToySheet,
  menuBaseFromPrices,
  menuTopFromPrices,
  patternToyPrice,
  patternsForSharedMenu,
  patternsForToyMenu,
  repairPatternPriceUniqueness,
  setToyPatternPrice,
} from '../../utils/pricing'

import {
  ensureUsdQuotesForTokens,
  peekUsdPerTipUnit,
  peekUsdQuoteMap,
  resolveUsdPerTipUnit,
  type TipCoinForUsd,
} from '../../utils/tipUsd'

import {
  toysForTipMenu,
} from '../../utils/tipFilterToys'

import {
  applyToyMenuPack,
  buildToyMenuPack,
  downloadToyMenuPack,
  parseToyMenuPack,
} from '../../utils/toyMenuPack'

import type { TipMenuStudioBag } from './studioState'
import { DEFAULT_USD_TIP_LO } from './studioState'
import { DEFAULT_USD_TIP_HI } from './studioState'

import { registerPaintMenuCore } from './registerPaintMenuCore'
import { registerPaintMenuPatterns } from './registerPaintMenuPatterns'

export function registerPaintMenu(studio: TipMenuStudioBag): void {
  registerPaintMenuCore(studio)
  registerPaintMenuPatterns(studio)
}
