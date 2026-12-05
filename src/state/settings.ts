import { STORAGE_KEY } from '../chain/config'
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

function applyPatternCatalog(s: Saved): Saved {
  rebuildPatterns(s.customPatterns, s.patternOverrides)
  s.patternPrices = normalizePatternPrices(s.patternPrices)
  s.toyPatternPrices = ensureUniqueToyPatternPrices(
    s.patternPrices,
    normalizeToyPatternPrices(s.toyPatternPrices),
  )
  s.patternRatings = normalizePatternRatings(s.patternRatings)
  return s
}

export function loadSettings(): Saved {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const d = structuredClone(defaults)
      d.savedTokens = ensureBuiltinTipTokens(d.savedTokens)
      return applyPatternCatalog(d)
    }
    const merged = applyPatternCatalog(mergeSaved(JSON.parse(raw) as Blob))
    return merged
  } catch {
    const d = structuredClone(defaults)
    d.savedTokens = ensureBuiltinTipTokens(d.savedTokens)
    return applyPatternCatalog(d)
  }
}

export function saveSettings(s: Saved): boolean {
  rebuildPatterns(s.customPatterns, s.patternOverrides)
  // Never persist tip-menu SVG snapshots in overlayQr — bloats storage and can
  // QuotaExceeded → reload keeps the last good write; surface failures in UI.
  const overlayQr = normalizeOverlayQr({
    ...(s.overlayQr || defaultOverlayQr),
    menuOffers: [],
  })
  const clean: Saved = {
    chainKey: s.chainKey,
    receive: s.receive,
    savedWallets: normalizeSavedWallets(s.savedWallets),
    rpcList: s.rpcList,
    minAmount: s.minAmount,
    tokenAddress: isBlockedTipToken(s.tokenAddress) ? '' : s.tokenAddress,
    tokenDecimals: s.tokenDecimals,
    tokenSymbol: isBlockedTipToken(s.tokenAddress)
      ? 'PLS'
      : s.tokenSymbol,
    savedTokens: ensureBuiltinTipTokens(
      normalizeSavedTokens(s.savedTokens),
      s.hiddenTipCoins,
    ),
    coinRewardRules: normalizeCoinRewardRules(s.coinRewardRules),
    acceptedStables: normalizeAcceptedStables(s.acceptedStables),
    paintCoinKeys: normalizePaintCoinKeys(s.paintCoinKeys),
    hiddenTipCoins: normalizeAddrList(s.hiddenTipCoins),
    poolWatch: Boolean(s.poolWatch),
    pools: normalizeWatchedPools(s.pools),
    bridges: normalizeWatchedBridges(s.bridges),
    chainLogs: normalizeWatchedChainLogs(s.chainLogs),
    backend: s.backend,
    intifaceUrl: s.intifaceUrl,
    lovenseLocalIp: s.lovenseLocalIp,
    lovenseAppId: s.lovenseAppId,
    nightMode: s.nightMode,
    dryRun: false,
    queueGapMs: s.queueGapMs,
    maxQueue: s.maxQueue,
    pollMs: s.pollMs,
    watchLive: Boolean(s.watchLive),
    watchLiveSince: clampInt(s.watchLiveSince, 0, Number.MAX_SAFE_INTEGER, 0),
    hardwareLive: s.hardwareLive !== false,
    defaultPattern: s.defaultPattern,
    patternPrices: normalizePatternPrices(s.patternPrices),
    toyPatternPrices: ensureUniqueToyPatternPrices(
      normalizePatternPrices(s.patternPrices),
      normalizeToyPatternPrices(s.toyPatternPrices),
    ),
    patternRatings: s.patternRatings,
    disabledPatterns: s.disabledPatterns,
    featuredPatterns: s.featuredPatterns,
    disabledToys: s.disabledToys,
    toyMotorMasks: normalizeToyMotorMasks(s.toyMotorMasks),
    toyIdentity: normalizeToyIdentity(s.toyIdentity),
    savedToys: normalizeSavedToys(s.savedToys),
    menuSort: s.menuSort,
    menuUsdLo: clampUsdTip(s.menuUsdLo, defaults.menuUsdLo),
    menuUsdHi: clampUsdTip(s.menuUsdHi, defaults.menuUsdHi),
    toyMenuUsd: normalizeToyMenuUsd(s.toyMenuUsd),
    menuMaxVibe: clampMenuMaxVibe(s.menuMaxVibe, defaults.menuMaxVibe),
    toyMaxVibe: normalizeToyMaxVibe(s.toyMaxVibe),
    menuFilterFullCatalog: Boolean(s.menuFilterFullCatalog),
    menuFilterToyIds:
      s.menuFilterToyIds === null
        ? null
        : Array.isArray(s.menuFilterToyIds)
          ? s.menuFilterToyIds.filter((x) => typeof x === 'string' && x.trim())
          : null,
    overlayStyle: normalizeOverlayStyle(s.overlayStyle),
    overlayQr,
    overlayMenu: normalizeOverlayMenuStyle(s.overlayMenu),
    customPatterns: s.customPatterns,
    patternOverrides: s.patternOverrides,
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean))
    return true
  } catch (e) {
    // Quota or private mode — keep in-memory state; try a slimmer write once.
    console.warn('[settings] localStorage save failed', e)
    try {
      const slim = {
        ...clean,
        patternOverrides: {},
        customPatterns: clean.customPatterns.slice(0, 32),
        overlayQr: normalizeOverlayQr({
          ...clean.overlayQr,
          menuOffers: [],
        }),
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim))
      return true
    } catch {
      return false
    }
  }
}

