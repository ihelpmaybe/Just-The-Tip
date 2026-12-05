import { normalizeWatchedPools } from '../chain/pools'
import { normalizeWatchedBridges } from '../chain/bridges'
import { normalizeWatchedChainLogs } from '../chain/chainLogs'
import {
  adoptCurrentDefaultRpcsIfStock,
  defaultRpcs,
  formatRpcList,
  normalizeChainKey,
} from '../chain/config'
import type { DeviceBackend } from '../device/controller'
import {
  isPatternId,
  normalizePatternDefList,
  normalizePatternOverrides,
  rebuildPatterns,
} from '../utils/patterns'
import {
  defaultPatternPrices,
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

export type Blob = Partial<Saved> & {
  lovenseUrl?: string
  rpcUrl?: string
  priceTiers?: unknown
  intensity?: unknown
  usePriceTiers?: unknown
}

/** Normalize raw/partial settings (localStorage or import file). */
export function mergeSaved(
  partial: Blob,
  previous: Saved = defaults,
): Saved {
  let rpcList = partial.rpcList
  if (!rpcList && partial.rpcUrl) rpcList = partial.rpcUrl
  if (!rpcList) {
    rpcList =
      previous.rpcList ||
      formatRpcList(
        defaultRpcs(
          normalizeChainKey(partial.chainKey ?? previous.chainKey),
        ),
      )
  }
  rpcList = adoptCurrentDefaultRpcsIfStock(String(rpcList || ''))

  let patternPrices: PatternPrices
  if (
    partial.patternPrices &&
    typeof partial.patternPrices === 'object' &&
    !Array.isArray(partial.patternPrices)
  ) {
    patternPrices = normalizePatternPrices(partial.patternPrices)
  } else {
    patternPrices =
      pricesFromLegacyTiers(partial.priceTiers) ?? defaultPatternPrices()
  }

  const merged: Saved = {
    chainKey: normalizeChainKey(
      partial.chainKey ?? previous.chainKey ?? defaults.chainKey,
    ),
    receive: partial.receive ?? previous.receive ?? '',
    savedWallets: normalizeSavedWallets(
      partial.savedWallets ?? previous.savedWallets,
    ),
    rpcList,
    minAmount: Number(partial.minAmount ?? previous.minAmount) || 0,
    tokenAddress: (() => {
      const addr = partial.tokenAddress ?? previous.tokenAddress ?? ''
      return isBlockedTipToken(addr) ? '' : addr
    })(),
    tokenDecimals: Number(partial.tokenDecimals ?? previous.tokenDecimals) || 18,
    tokenSymbol: (() => {
      const addr = partial.tokenAddress ?? previous.tokenAddress ?? ''
      if (isBlockedTipToken(addr)) return 'PLS'
      return partial.tokenSymbol || previous.tokenSymbol || 'TOKEN'
    })(),
    savedTokens: ensureBuiltinTipTokens(
      normalizeSavedTokens(partial.savedTokens ?? previous.savedTokens),
      partial.hiddenTipCoins ?? previous.hiddenTipCoins,
    ),
    coinRewardRules: (() => {
      if (Object.prototype.hasOwnProperty.call(partial, 'coinRewardRules')) {
        return normalizeCoinRewardRules(partial.coinRewardRules)
      }
      const fromPrev = normalizeCoinRewardRules(previous.coinRewardRules)
      if (fromPrev.length) return fromPrev
      // One-shot migration: seed matrix from the old single-token ladder.
      return migratePatternPricesToCoinRewards({
        patternPrices,
        tokenAddress: partial.tokenAddress ?? previous.tokenAddress ?? '',
        tokenSymbol: partial.tokenSymbol || previous.tokenSymbol || 'TOKEN',
        existing: [],
      })
    })(),
    acceptedStables: normalizeAcceptedStables(
      (partial as { acceptedStables?: unknown }).acceptedStables ??
        (previous as { acceptedStables?: unknown }).acceptedStables,
      (partial as { acceptStables?: unknown }).acceptStables !== undefined
        ? Boolean((partial as { acceptStables?: unknown }).acceptStables)
        : (previous as { acceptStables?: unknown }).acceptStables !== undefined
          ? Boolean((previous as { acceptStables?: unknown }).acceptStables)
          : undefined,
    ),
    paintCoinKeys: normalizePaintCoinKeys(
      partial.paintCoinKeys ?? previous.paintCoinKeys,
    ),
    hiddenTipCoins: normalizeAddrList(
      partial.hiddenTipCoins ?? previous.hiddenTipCoins,
    ),
    poolWatch:
      partial.poolWatch === undefined
        ? Boolean(previous.poolWatch)
        : Boolean(partial.poolWatch),
    pools: normalizeWatchedPools(
      partial.pools !== undefined ? partial.pools : previous.pools,
    ),
    bridges: normalizeWatchedBridges(
      (partial as { bridges?: unknown }).bridges !== undefined
        ? (partial as { bridges?: unknown }).bridges
        : (previous as { bridges?: unknown }).bridges,
    ),
    chainLogs: normalizeWatchedChainLogs(
      (partial as { chainLogs?: unknown }).chainLogs !== undefined
        ? (partial as { chainLogs?: unknown }).chainLogs
        : (previous as { chainLogs?: unknown }).chainLogs,
    ),
    backend: (() => {
      const raw = String(
        (partial.backend as string) || previous.backend || 'lovense',
      ).trim()
      if (raw === 'bluetooth' || raw === 'ble' || raw === 'toy')
        return 'bluetooth' as DeviceBackend
      if (raw === 'lovense') return 'lovense' as DeviceBackend
      if (raw === 'lovense-remote' || raw === 'remote')
        return 'lovense-remote' as DeviceBackend
      if (raw === 'intiface') return 'intiface' as DeviceBackend
      // Retired Preview (fake toy) and local emu → Connect
      return 'lovense' as DeviceBackend
    })(),
    intifaceUrl: partial.intifaceUrl || previous.intifaceUrl || defaults.intifaceUrl,
    lovenseLocalIp: (() => {
      const ip = String(
        partial.lovenseLocalIp ||
          partial.lovenseUrl ||
          previous.lovenseLocalIp ||
          defaults.lovenseLocalIp ||
          '',
      ).trim()
      // Drop leftover loopback — that only applied to the retired local emulator
      if (
        /^127\.0\.0\.1\b/i.test(ip) ||
        /^localhost\b/i.test(ip) ||
        /\/\/127\.0\.0\.1\b/i.test(ip) ||
        /\/\/localhost\b/i.test(ip)
      ) {
        return ''
      }
      return ip
    })(),
    lovenseAppId: partial.lovenseAppId ?? previous.lovenseAppId ?? '',
    nightMode: partial.nightMode !== false,
    dryRun: false,
    queueGapMs: clampInt(partial.queueGapMs, 0, 10_000, defaults.queueGapMs),
    maxQueue: clampInt(partial.maxQueue, 1, 256, defaults.maxQueue),
    pollMs: clampInt(partial.pollMs, 1500, 30_000, defaults.pollMs),
    watchLive: Boolean(
      partial.watchLive ?? previous.watchLive ?? defaults.watchLive,
    ),
    watchLiveSince: clampInt(
      partial.watchLiveSince ?? previous.watchLiveSince,
      0,
      Number.MAX_SAFE_INTEGER,
      0,
    ),
    hardwareLive: Boolean(
      partial.hardwareLive ?? previous.hardwareLive ?? defaults.hardwareLive,
    ),
    defaultPattern:
      (typeof partial.defaultPattern === 'string'
        ? partial.defaultPattern
        : previous.defaultPattern) || defaults.defaultPattern,
    patternPrices,
    toyPatternPrices: normalizeToyPatternPrices(
      partial.toyPatternPrices ?? previous.toyPatternPrices,
    ),
    patternRatings: normalizePatternRatings(
      partial.patternRatings ?? previous.patternRatings,
    ),
    disabledPatterns: Array.isArray(partial.disabledPatterns)
      ? (partial.disabledPatterns as string[]).filter((x) => typeof x === 'string')
      : previous.disabledPatterns?.length
        ? [...previous.disabledPatterns]
        : defaults.disabledPatterns,
    featuredPatterns: Array.isArray(partial.featuredPatterns)
      ? (partial.featuredPatterns as string[]).filter((x) => typeof x === 'string')
      : previous.featuredPatterns?.length
        ? [...previous.featuredPatterns]
        : [],
    disabledToys: Array.isArray(partial.disabledToys)
      ? (partial.disabledToys as string[]).filter(
          (x) => typeof x === 'string' && x.trim(),
        )
      : previous.disabledToys?.length
        ? [...previous.disabledToys]
        : [],
    toyMotorMasks: normalizeToyMotorMasks(
      partial.toyMotorMasks ?? previous.toyMotorMasks,
    ),
    toyIdentity: normalizeToyIdentity(
      partial.toyIdentity ?? previous.toyIdentity,
    ),
    savedToys: normalizeSavedToys(partial.savedToys ?? previous.savedToys),
    menuSort: isMenuSort(partial.menuSort)
      ? partial.menuSort
      : isMenuSort(previous.menuSort)
        ? previous.menuSort
        : defaults.menuSort,
    menuUsdLo: clampUsdTip(
      partial.menuUsdLo ?? previous.menuUsdLo,
      defaults.menuUsdLo,
    ),
    menuUsdHi: clampUsdTip(
      partial.menuUsdHi ?? previous.menuUsdHi,
      defaults.menuUsdHi,
    ),
    toyMenuUsd: normalizeToyMenuUsd(
      partial.toyMenuUsd ?? previous.toyMenuUsd,
    ),
    menuMaxVibe: clampMenuMaxVibe(
      partial.menuMaxVibe ?? previous.menuMaxVibe,
      defaults.menuMaxVibe,
    ),
    toyMaxVibe: normalizeToyMaxVibe(
      partial.toyMaxVibe ?? previous.toyMaxVibe,
    ),
    menuFilterFullCatalog: (() => {
      if (partial.menuFilterFullCatalog !== undefined) {
        return Boolean(partial.menuFilterFullCatalog)
      }
      // migrate old string filter
      const legacy =
        (partial as { menuToyFilter?: string }).menuToyFilter ??
        (previous as { menuToyFilter?: string }).menuToyFilter
      if (legacy === '') return true
      return Boolean(previous.menuFilterFullCatalog)
    })(),
    menuFilterToyIds: (() => {
      if (partial.menuFilterToyIds === null) return null
      if (Array.isArray(partial.menuFilterToyIds)) {
        return (partial.menuFilterToyIds as string[]).filter(
          (x) => typeof x === 'string' && x.trim(),
        )
      }
      if (previous.menuFilterToyIds === null) return null
      if (Array.isArray(previous.menuFilterToyIds)) {
        return [...previous.menuFilterToyIds]
      }
      const legacy =
        (partial as { menuToyFilter?: string }).menuToyFilter ??
        (previous as { menuToyFilter?: string }).menuToyFilter
      if (legacy === '*') return null
      if (typeof legacy === 'string' && legacy && legacy !== '') {
        return [legacy]
      }
      return null
    })(),
    overlayStyle: normalizeOverlayStyle(
      partial.overlayStyle ?? previous.overlayStyle ?? defaultOverlayStyle,
    ),
    overlayQr: normalizeOverlayQr(
      partial.overlayQr ?? previous.overlayQr ?? defaultOverlayQr,
    ),
    overlayMenu: normalizeOverlayMenuStyle(
      partial.overlayMenu ?? previous.overlayMenu ?? defaultOverlayMenuStyle,
    ),
    customPatterns: normalizePatternDefList(
      partial.customPatterns ?? previous.customPatterns,
    ),
    patternOverrides: normalizePatternOverrides(
      partial.patternOverrides ?? previous.patternOverrides,
    ),
  }

  rebuildPatterns(merged.customPatterns, merged.patternOverrides)
  merged.patternPrices = normalizePatternPrices(merged.patternPrices)
  merged.toyPatternPrices = ensureUniqueToyPatternPrices(
    merged.patternPrices,
    normalizeToyPatternPrices(merged.toyPatternPrices),
  )
  merged.patternRatings = normalizePatternRatings(merged.patternRatings)
  merged.disabledPatterns = normalizeDisabledPatterns(merged.disabledPatterns)
  merged.featuredPatterns = normalizeFeaturedPatterns(merged.featuredPatterns)
  if (!isPatternId(merged.defaultPattern)) {
    merged.defaultPattern = defaults.defaultPattern
  }
  return merged
}
