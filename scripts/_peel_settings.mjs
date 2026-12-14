import fs from 'fs'

const src = fs.readFileSync('src/state/settings.ts', 'utf8')
const lines = src.split(/\r?\n/)

// Line numbers are 1-based as shown in editor; convert to 0-based slices.
const typesBody = lines.slice(90, 274).join('\n') // 91..274 Saved+defaults
const helpersBody = lines.slice(275, 417).join('\n') // 276..417
const mergeBody = lines.slice(419, 698).join('\n') // 420..698 Blob+mergeSaved
const persistBody = lines.slice(699).join('\n') // 700..EOF

const typesFile = `import { type WatchedPool } from '../chain/pools'
import { type WatchedBridge } from '../chain/bridges'
import { type WatchedChainLog } from '../chain/chainLogs'
import {
  defaultRpcs,
  formatRpcList,
  type ChainKey,
} from '../chain/config'
import type { DeviceBackend } from '../device/controller'
import {
  type PatternDef,
  type PatternId,
} from '../utils/patterns'
import {
  defaultPatternPrices,
  defaultPatternRatings,
  defaultShipDisabledPatterns,
  type MenuSort,
  type PatternPrices,
  type PatternRatings,
  type ToyPatternPrices,
} from '../utils/pricing'
import { type SavedWallet } from './wallets'
import { type SavedToken } from './tokens'
import { type CoinRewardRule } from './coinRewards'
import { type ToyIdentityOverride } from '../utils/toyIdentity'
import type { DeviceToy } from '@pulsefans/domain/types/device'
import {
  defaultOverlayStyle,
  type OverlayStyle,
} from '../overlay'
import {
  defaultOverlayQr,
  type OverlayQr,
} from '../overlay/qrState'
import {
  defaultOverlayMenuStyle,
  type OverlayMenuStyle,
} from '../overlay/menuStyle'

export type { SavedWallet }
export type { SavedToken }
export type { ToyIdentityOverride }
export type { CoinRewardRule }

${typesBody}
`

// Promote private helpers that other modules need.
const helpersPromoted = helpersBody
  .replace(/^function normalizeToyMotorMasks/m, 'export function normalizeToyMotorMasks')
  .replace(/^function clampUsdTip/m, 'export function clampUsdTip')
  .replace(/^function normalizeAddrList/m, 'export function normalizeAddrList')
  .replace(/^function normalizeAcceptedStables/m, 'export function normalizeAcceptedStables')
  .replace(/^function normalizeToyMaxVibe/m, 'export function normalizeToyMaxVibe')
  .replace(/^function normalizeToyMenuUsd/m, 'export function normalizeToyMenuUsd')

const normalizeFile = `import {
  isRetiredTipPreset,
  STABLE_TIP_PRESET_ADDRESSES,
} from './tokens'
import { defaults, type Saved } from './settingsTypes'

${helpersPromoted}
`

const mergeFile = `import { normalizeWatchedPools } from '../chain/pools'
import { normalizeWatchedBridges } from '../chain/bridges'
import { normalizeWatchedChainLogs } from '../chain/chainLogs'
import {
  adoptCurrentDefaultRpcsIfStock,
  defaultRpcs,
  formatRpcList,
  normalizeChainKey,
} from '../chain/config'
import {
  isPatternId,
  normalizePatternDefList,
  normalizePatternOverrides,
} from '../utils/patterns'
import {
  defaultPatternPrices,
  defaultPatternRatings,
  isMenuSort,
  normalizeDisabledPatterns,
  normalizeFeaturedPatterns,
  normalizePatternPrices,
  normalizePatternRatings,
  normalizeToyPatternPrices,
  ensureUniqueToyPatternPrices,
  pricesFromLegacyTiers,
  type PatternPrices,
} from '../utils/pricing'
import { normalizeSavedWallets } from './wallets'
import {
  ensureBuiltinTipTokens,
  isBlockedTipToken,
  normalizeSavedTokens,
} from './tokens'
import {
  migratePatternPricesToCoinRewards,
  normalizeCoinRewardRules,
} from './coinRewards'
import { normalizeToyIdentity } from '../utils/toyIdentity'
import { normalizeSavedToys } from '../utils/tipFilterToys'
import {
  defaultOverlayStyle,
  normalizeOverlayStyle,
} from '../overlay'
import {
  defaultOverlayQr,
  normalizeOverlayQr,
} from '../overlay/qrState'
import {
  defaultOverlayMenuStyle,
  normalizeOverlayMenuStyle,
} from '../overlay/menuStyle'
import { defaults, type Saved } from './settingsTypes'
import {
  clampInt,
  clampMenuMaxVibe,
  clampUsdTip,
  normalizeAcceptedStables,
  normalizeAddrList,
  normalizePaintCoinKeys,
  normalizeToyMaxVibe,
  normalizeToyMenuUsd,
  normalizeToyMotorMasks,
} from './settingsNormalize'

${mergeBody.replace(/^type Blob/m, 'export type Blob')}
`

const settingsFile = `import { STORAGE_KEY } from '../chain/config'
import { rebuildPatterns } from '../utils/patterns'
import {
  normalizePatternPrices,
  normalizePatternRatings,
  normalizeToyPatternPrices,
  ensureUniqueToyPatternPrices,
} from '../utils/pricing'
import {
  ensureBuiltinTipTokens,
  isBlockedTipToken,
  normalizeSavedTokens,
} from './tokens'
import { normalizeCoinRewardRules } from './coinRewards'
import { normalizeToyIdentity } from '../utils/toyIdentity'
import { normalizeSavedToys } from '../utils/tipFilterToys'
import { normalizeWatchedPools } from '../chain/pools'
import { normalizeWatchedBridges } from '../chain/bridges'
import { normalizeWatchedChainLogs } from '../chain/chainLogs'
import { normalizeSavedWallets } from './wallets'
import {
  defaultOverlayQr,
  normalizeOverlayQr,
} from '../overlay/qrState'
import { normalizeOverlayStyle } from '../overlay'
import { normalizeOverlayMenuStyle } from '../overlay/menuStyle'
import { defaults, type Saved } from './settingsTypes'
import {
  clampInt,
  clampMenuMaxVibe,
  clampUsdTip,
  normalizeAcceptedStables,
  normalizeAddrList,
  normalizePaintCoinKeys,
  normalizeToyMaxVibe,
  normalizeToyMenuUsd,
  normalizeToyMotorMasks,
} from './settingsNormalize'
import { mergeSaved, type Blob } from './settingsMerge'

export type {
  SavedWallet,
  SavedToken,
  ToyIdentityOverride,
  CoinRewardRule,
  Saved,
} from './settingsTypes'
export { defaults } from './settingsTypes'
export {
  clampInt,
  clampMenuMaxVibe,
  isAcceptedStableTip,
  NATIVE_PAINT_COIN_KEY,
  normalizePaintCoinKeys,
  resolveToyMaxVibe,
} from './settingsNormalize'
export { mergeSaved } from './settingsMerge'

${persistBody}
`

fs.writeFileSync('src/state/settingsTypes.ts', typesFile)
fs.writeFileSync('src/state/settingsNormalize.ts', normalizeFile)
fs.writeFileSync('src/state/settingsMerge.ts', mergeFile)
fs.writeFileSync('src/state/settings.ts', settingsFile)

for (const f of [
  'settingsTypes.ts',
  'settingsNormalize.ts',
  'settingsMerge.ts',
  'settings.ts',
]) {
  const n = fs.readFileSync(`src/state/${f}`, 'utf8').split(/\n/).length
  console.log(n, f)
}
