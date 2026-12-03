// @ts-nocheck — mechanical peel; behavior matches tipMenuStudio monolith.
import { isAddress } from 'viem'
import { CHAINS } from '../../chain/config'
import {
  coinRewardTokenAddresses,
  ensureUniqueCoinRewardRules,
  removeCoinRewardRules,
  upsertCoinRewardRules,
  usdTargetToTokenAmount,
  type CoinRewardRule,
} from '../../state/coinRewards'

import {
  EXTRA_SAVED_TOKEN_PRESETS,
  hideTipBoardToken,
  isExtraSavedTipToken,
  isFrontTipBoardToken,
  isRetiredTipPreset,
  isStableTipPreset,
  isTipBoardSuggestion,
  rememberToken,
  TIP_BOARD_SUGGESTIONS,
  tokenDisplayLabel,
  unhideTipBoardToken,
} from '../../state/tokens'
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

export function registerCoinCore(studio: TipMenuStudioBag): void {
  studio.invalidateUsdTargetSheetCache = function invalidateUsdTargetSheetCache() {
    studio.usdTargetSheetCache = null
  }

  studio.setCoinMatrixStatus = function setCoinMatrixStatus(_msg: string) {
    // Status lines under Whitelist were removed as redundant.
  }

  studio.noPriceDetectedNote = function noPriceDetectedNote(coinLabel: string): string {
    return `No price detected for ${coinLabel} — waiting for PulseChain quote`
  }

  studio.updatePaintHint = function updatePaintHint(_note?: string) {
    // Paint hint under Whitelist was removed as redundant.
  }

  studio.persistCoinRules = function persistCoinRules(rules: CoinRewardRule[]) {
    const toyIds = [
      ...new Set(
        (studio.ctx.menuFitToys() || [])
          .map((t) => t.id)
          .filter(Boolean) as string[],
      ),
    ]
    const quotes = peekUsdQuoteMap(coinRewardTokenAddresses(rules))
    const decimalsByToken: Record<string, number> = { '': 18 }
    for (const saved of studio.state().savedTokens || []) {
      decimalsByToken[saved.address.toLowerCase()] = saved.decimals
    }
    const active = (studio.state().tokenAddress || '').trim().toLowerCase()
    if (active) decimalsByToken[active] = studio.state().tokenDecimals
    const unique = ensureUniqueCoinRewardRules(rules, {
      extraToyIds: toyIds,
      quotes,
      decimalsByToken,
    })
    studio.invalidateUsdTargetSheetCache()
    studio.state().coinRewardRules = unique
    studio.ctx.saveSettings({
      ...studio.ctx.readForm(),
      coinRewardRules: unique,
    })
  }

  studio.decimalsForToken = function decimalsForToken(tokenAddress: string): number {
    const key = tokenAddress.toLowerCase()
    if (!key) return 18
    const saved = (studio.state().savedTokens || []).find(
      (t) => t.address.toLowerCase() === key,
    )
    if (saved) return saved.decimals
    if (studio.state().tokenAddress.toLowerCase() === key) return studio.state().tokenDecimals
    return 18
  }

  studio.coinsForPriceBoard = function coinsForPriceBoard(): Array<{
    key: string
    label: string
    tokenAddress: string
  }> {
    const chain = CHAINS[studio.state().chainKey]
    const rows: Array<{ key: string; label: string; tokenAddress: string }> = [
      { key: '', label: chain.symbol, tokenAddress: '' },
    ]
    const hidden = new Set(
      (studio.state().hiddenTipCoins || []).map((a) => a.trim().toLowerCase()),
    )
    const seen = new Set<string>([''])
    for (const token of studio.state().savedTokens || []) {
      const key = token.address.toLowerCase()
      if (
        !key ||
        seen.has(key) ||
        hidden.has(key) ||
        isRetiredTipPreset(key)
      )
        continue
      seen.add(key)
      rows.push({
        key,
        label: tokenDisplayLabel(token) || token.symbol || 'TOKEN',
        tokenAddress: token.address,
      })
    }
    const activeRaw = studio.state().tokenAddress.trim()
    if (
      activeRaw &&
      isAddress(activeRaw) &&
      !isRetiredTipPreset(activeRaw) &&
      !hidden.has(activeRaw.toLowerCase())
    ) {
      const key = activeRaw.toLowerCase()
      if (!seen.has(key)) {
        rows.push({
          key,
          label:
            studio.ctx.getTokenLabelFieldValue().trim() ||
            studio.ctx.tokenLabelForAddress(activeRaw) ||
            studio.state().tokenSymbol ||
            'TOKEN',
          tokenAddress: activeRaw,
        })
      }
    }
    return rows
  }

  /**
   * Board chips: selected Suggestions (PLS), Save-token rows, and custom saved tokens.
   * Nothing auto-pins — pick PLS from Suggestions or Save token.
   */
  studio.coinsForFrontChips = function coinsForFrontChips(): Array<{
    key: string
    label: string
    tokenAddress: string
  }> {
    const all = studio.coinsForPriceBoard()
    const out: Array<{ key: string; label: string; tokenAddress: string }> = []
    for (const preset of TIP_BOARD_SUGGESTIONS) {
      const coin = all.find((c) => c.key === preset.address.toLowerCase())
      if (coin && studio.selectedCoinKeys.has(coin.key)) out.push(coin)
    }
    const native = all.find((c) => !c.key)
    if (native && studio.selectedCoinKeys.has('')) out.push(native)
    for (const coin of all) {
      if (isFrontTipBoardToken(coin.tokenAddress)) continue
      if (isTipBoardSuggestion(coin.tokenAddress)) continue
      if (isExtraSavedTipToken(coin.tokenAddress)) continue
      out.push(coin)
    }
    return out
  }

  studio.coinsForSuggestionMenu = function coinsForSuggestionMenu(): Array<{
    key: string
    label: string
    tokenAddress: string
  }> {
    const board = studio.coinsForPriceBoard()
    const byKey = new Map(board.map((c) => [c.key, c]))
    const out: Array<{ key: string; label: string; tokenAddress: string }> = []
    const seen = new Set<string>()
    const push = (coin: {
      key: string
      label: string
      tokenAddress: string
    }) => {
      const id = coin.key || NATIVE_COIN_KEY
      if (seen.has(id) || studio.selectedCoinKeys.has(coin.key)) return
      seen.add(id)
      out.push(coin)
    }
    const native = byKey.get('')
    if (native) push(native)
    for (const preset of TIP_BOARD_SUGGESTIONS) {
      const key = preset.address.toLowerCase()
      const coin = byKey.get(key)
      if (coin) {
        push(coin)
        continue
      }
      push({
        key,
        label: preset.label || preset.symbol,
        tokenAddress: preset.address,
      })
    }
    for (const preset of EXTRA_SAVED_TOKEN_PRESETS) {
      const key = preset.address.toLowerCase()
      if (byKey.has(key)) continue
      push({
        key,
        label: preset.label || preset.symbol,
        tokenAddress: preset.address,
      })
    }
    const hidden = new Set(
      (studio.state().hiddenTipCoins || []).map((a) => a.trim().toLowerCase()),
    )
    for (const token of studio.state().savedTokens || []) {
      const key = token.address.toLowerCase()
      if (!hidden.has(key)) continue
      if (
        isFrontTipBoardToken(key) ||
        isTipBoardSuggestion(key) ||
        isExtraSavedTipToken(key)
      )
        continue
      push({
        key,
        label: tokenDisplayLabel(token) || token.symbol || 'TOKEN',
        tokenAddress: token.address,
      })
    }
    return out
  }

  studio.canRemoveBoardCoin = function canRemoveBoardCoin(coin: {
    key: string
    tokenAddress: string
  }): boolean {
    if (isFrontTipBoardToken(coin.tokenAddress)) {
      return studio.selectedCoinKeys.has('')
    }
    if (isTipBoardSuggestion(coin.tokenAddress)) return false
    return Boolean(coin.key)
  }

  studio.hideBoardCoin = function hideBoardCoin(coin: {
    key: string
    label: string
    tokenAddress: string
  }) {
    if (isFrontTipBoardToken(coin.tokenAddress)) {
      if (studio.selectedCoinKeys.has('')) studio.togglePaintCoin(coin)
      studio.paintCoinPrice()
      return
    }
    if (!studio.canRemoveBoardCoin(coin)) return
    if (studio.selectedCoinKeys.has(coin.key)) {
      studio.selectedCoinKeys.delete(coin.key)
      studio.clearPaintForCoin(coin.key)
      if (!studio.selectedCoinKeys.size) studio.clearAllPaint()
      else studio.distributeWhitelistAcrossToys()
      studio.persistPaintWhitelist()
    }
    const hiddenTipCoins = hideTipBoardToken(
      studio.state().hiddenTipCoins,
      coin.tokenAddress,
    )
    studio.state().hiddenTipCoins = hiddenTipCoins
    studio.ctx.saveSettings({
      ...studio.ctx.readForm(),
      hiddenTipCoins,
      savedTokens: studio.state().savedTokens,
    })
    studio.paintCoinPrice()
    studio.paintPatterns()
    studio.ctx.paintSession()
  }

  studio.restoreHiddenBoardCoin = function restoreHiddenBoardCoin(coin: {
    key: string
    label: string
    tokenAddress: string
  }) {
    const preset =
      TIP_BOARD_SUGGESTIONS.find(
        (p) => p.address.toLowerCase() === coin.key,
      ) ||
      EXTRA_SAVED_TOKEN_PRESETS.find(
        (p) => p.address.toLowerCase() === coin.key,
      )
    const saved = (studio.state().savedTokens || []).find(
      (t) => t.address.toLowerCase() === coin.key,
    )
    const hiddenTipCoins = unhideTipBoardToken(
      studio.state().hiddenTipCoins,
      coin.tokenAddress,
    )
    const savedTokens = rememberToken(studio.state().savedTokens || [], coin.tokenAddress, {
      symbol: preset?.symbol || saved?.symbol || coin.label,
      decimals: preset?.decimals ?? saved?.decimals ?? 18,
      label: preset?.label || saved?.label || coin.label,
    })
    studio.state().hiddenTipCoins = hiddenTipCoins
    studio.state().savedTokens = savedTokens
    studio.ctx.saveSettings({
      ...studio.ctx.readForm(),
      hiddenTipCoins,
      savedTokens,
    })
  }

  studio.selectedPaintCoins = function selectedPaintCoins(): Array<{
    key: string
    label: string
    tokenAddress: string
  }> {
    // Bridged stables tip by USD — never paint matrix rows.
    return studio.coinsForPriceBoard().filter(
      (c) => studio.selectedCoinKeys.has(c.key) && !isStableTipPreset(c.tokenAddress),
    )
  }

  /**
   * Nothing whitelisted means nothing painted — drop every rule, including
   * leftovers from coins that are no longer on the board.
   */
  studio.clearAllPaint = function clearAllPaint(): boolean {
    if (!(studio.state().coinRewardRules || []).length) return false
    studio.persistCoinRules([])
    return true
  }

  /** Drop every pattern/toy assignment for one tip coin. */
  studio.clearPaintForCoin = function clearPaintForCoin(tokenKey: string) {
    const key = String(tokenKey || '')
      .trim()
      .toLowerCase()
    const before = studio.state().coinRewardRules || []
    const next = removeCoinRewardRules(before, { tokenAddresses: [key] })
    if (next.length === before.length) return false
    studio.persistCoinRules(next)
    return true
  }

  /**
   * Chip selection is the paint whitelist — persisted in paintCoinKeys.
   * Do not re-select from coinRewardRules on reload (that forced PLSX/PUMP
   * back on after the operator cleared them).
   */
  studio.restorePaintSelectionFromRules = function restorePaintSelectionFromRules() {
    if (studio.restoredPaintSelection) return
    studio.restoredPaintSelection = true
    studio.selectedCoinKeys.clear()
    // Ensure suggestion chips in paintCoinKeys (incl. stables) are on the board.
    let savedTokens = studio.state().savedTokens || []
    let tokensChanged = false
    for (const saved of studio.state().paintCoinKeys || []) {
      const key = saved === NATIVE_COIN_KEY ? '' : String(saved || '').toLowerCase()
      if (!key) continue
      if ((savedTokens || []).some((t) => t.address.toLowerCase() === key)) continue
      const preset =
        TIP_BOARD_SUGGESTIONS.find((p) => p.address.toLowerCase() === key) ||
        EXTRA_SAVED_TOKEN_PRESETS.find((p) => p.address.toLowerCase() === key)
      if (!preset) continue
      savedTokens = rememberToken(savedTokens, preset.address, {
        symbol: preset.symbol,
        decimals: preset.decimals,
        label: preset.label,
      })
      tokensChanged = true
    }
    if (tokensChanged) {
      studio.state().savedTokens = savedTokens
      studio.ctx.saveSettings({ ...studio.ctx.readForm(), savedTokens })
    }
    const known = new Set(studio.coinsForPriceBoard().map((c) => c.key))
    for (const saved of studio.state().paintCoinKeys || []) {
      const key = saved === NATIVE_COIN_KEY ? '' : saved
      if (known.has(key)) studio.selectedCoinKeys.add(key)
    }
    studio.healOrphanPaint()
    studio.updatePaintHint()
  }

  /**
   * Painted coins must always have a selected chip, or there is no control
   * left to turn them off. Sessions saved before this rule existed could load
   * with painted tabs and an empty whitelist — drop that paint on sight.
   */
  studio.healOrphanPaint = function healOrphanPaint(): boolean {
    const before = studio.state().coinRewardRules || []
    if (!before.length) return false
    if (!studio.selectedCoinKeys.size) {
      studio.persistCoinRules([])
      studio.setCoinMatrixStatus('Cleared stuck paint — no coins were selected')
      return true
    }
    const next = before.filter((rule) =>
      studio.selectedCoinKeys.has(rule.tokenAddress.trim().toLowerCase()),
    )
    if (next.length === before.length) return false
    studio.persistCoinRules(next)
    studio.setCoinMatrixStatus('Cleared paint from unselected coins')
    return true
  }

  studio.persistPaintWhitelist = function persistPaintWhitelist() {
    // Native's key is '' — store it under a sentinel so it survives the save.
    const keys = [...studio.selectedCoinKeys].map((k) => k || NATIVE_COIN_KEY)
    const acceptedStables = keys.filter((k) => isStableTipPreset(k))
    studio.state().paintCoinKeys = keys
    studio.state().acceptedStables = acceptedStables
    studio.ctx.saveSettings({
      ...studio.ctx.readForm(),
      paintCoinKeys: keys,
      acceptedStables,
    })
  }

  /**
   * The tools card belongs to the active toy tab, so clearing paint only
   * touches that toy (shared/pattern-wide rules go when no tab is open).
   */
  studio.clearPaintFromVisibleToys = function clearPaintFromVisibleToys() {
    const activeId = studio.activePatternToyId || ''
    const before = studio.state().coinRewardRules || []
    const kept = before.filter((rule) => {
      if (!rule.toyIds.length) return Boolean(activeId)
      if (!activeId) return true
      if (!rule.toyIds.includes(activeId)) return true
      // Shared with other toys — keep the row, just drop this toy.
      return rule.toyIds.length > 1
    })
    const trimmed = kept.map((rule) =>
      activeId && rule.toyIds.length > 1 && rule.toyIds.includes(activeId)
        ? { ...rule, toyIds: rule.toyIds.filter((id) => id !== activeId) }
        : rule,
    )
    const changed =
      trimmed.length !== before.length ||
      trimmed.some((r, i) => r.toyIds.length !== before[i]?.toyIds.length)
    if (!changed) {
      studio.setCoinMatrixStatus('No paint to clear on this toy')
      return
    }
    studio.persistCoinRules(trimmed)
    studio.setCoinMatrixStatus(
      activeId ? 'Cleared paint from this toy' : 'Cleared shared menu paint',
    )
    studio.ctx.showError('')
    studio.paintCoinPrice()
    studio.paintPatterns()
    studio.ctx.paintSession()
  }

  studio.menuDurationBounds = function menuDurationBounds(toy?: CapabilitySource | null): {
    loMs: number
    hiMs: number
  } {
    const menu = toy
      ? patternsForToyMenu(toy, {
          disabled: studio.state().disabledPatterns,
          featured: studio.state().featuredPatterns,
          includeDisabled: false,
        })
      : patternsForSharedMenu({
          disabled: studio.state().disabledPatterns,
          featured: studio.state().featuredPatterns,
          includeDisabled: false,
        })
    return durationBoundsForPatterns(menu)
  }

  studio.usdTargetForPattern = function usdTargetForPattern(
    patternId: string,
    toyId: string | undefined,
    _tokenKey: string,
  ): number {
    const toy =
      (toyId &&
        (studio.ctx.menuFitToys() || []).find((t) => t.id === toyId)) ||
      null
    const menu = toy
      ? patternsForToyMenu(toy, {
          disabled: studio.state().disabledPatterns,
          featured: studio.state().featuredPatterns,
          includeDisabled: false,
        })
      : patternsForSharedMenu({
          disabled: studio.state().disabledPatterns,
          featured: studio.state().featuredPatterns,
          includeDisabled: false,
        })
    const toyUsd = toyId ? studio.state().toyMenuUsd?.[toyId] : undefined
    const lo = toyUsd?.lo || studio.state().menuUsdLo || DEFAULT_USD_TIP_LO
    const hi = Math.max(
      lo,
      toyUsd?.hi || studio.state().menuUsdHi || DEFAULT_USD_TIP_HI,
    )
    const bounds = studio.menuDurationBounds(toy)
    const cacheKey = `${toyId || ''}|${lo}|${hi}|${bounds.loMs}|${bounds.hiMs}|${menu.map((p) => p.id).join(',')}`
    if (!studio.usdTargetSheetCache || studio.usdTargetSheetCache.key !== cacheKey) {
      studio.usdTargetSheetCache = {
        key: cacheKey,
        sheet: uniqueUsdTargetsForPatterns(
          menu.map((p) => p.id),
          lo,
          hi,
          bounds,
        ),
      }
    }
    return (
      studio.usdTargetSheetCache.sheet[patternId] ??
      usdTargetAcrossDuration(patternId, lo, hi, bounds)
    )
  }

  /** Keep painted coin rows aligned to the scaled USD menu (unique SKUs). */
  studio.syncPaintedCoinRulesForScale = function syncPaintedCoinRulesForScale(scopeToyId?: string) {
    const rules = studio.state().coinRewardRules || []
    if (!rules.length) return
    const incoming: Array<Partial<CoinRewardRule>> = []
    for (const rule of rules) {
      if (!rule.enabled) continue
      if (scopeToyId) {
        if (!rule.toyIds.length || !rule.toyIds.includes(scopeToyId)) continue
        incoming.push({
          coin: rule.coin,
          tokenAddress: rule.tokenAddress,
          patternId: rule.patternId,
          usdTarget: studio.usdTargetForPattern(
            rule.patternId,
            scopeToyId,
            rule.tokenAddress.toLowerCase(),
          ),
          enabled: true,
          toyIds: rule.toyIds,
        })
        continue
      }
      if (rule.toyIds.length) continue
      incoming.push({
        coin: rule.coin,
        tokenAddress: rule.tokenAddress,
        patternId: rule.patternId,
        usdTarget: studio.usdTargetForPattern(
          rule.patternId,
          undefined,
          rule.tokenAddress.toLowerCase(),
        ),
        enabled: true,
        toyIds: [],
      })
    }
    if (!incoming.length) return
    studio.persistCoinRules(upsertCoinRewardRules(rules, incoming))
  }

  studio.syncAllPaintedCoinRulesFromMenus = function syncAllPaintedCoinRulesFromMenus() {
    const rules = studio.state().coinRewardRules || []
    if (!rules.length) return
    const incoming: Array<Partial<CoinRewardRule>> = []
    for (const rule of rules) {
      if (!rule.enabled) continue
      const scopeToyId = rule.toyIds.length === 1 ? rule.toyIds[0] : undefined
      incoming.push({
        coin: rule.coin,
        tokenAddress: rule.tokenAddress,
        patternId: rule.patternId,
        usdTarget: studio.usdTargetForPattern(
          rule.patternId,
          scopeToyId,
          rule.tokenAddress.toLowerCase(),
        ),
        enabled: true,
        toyIds: rule.toyIds,
      })
    }
    studio.persistCoinRules(upsertCoinRewardRules(rules, incoming))
  }

  studio.isCoinAssigned = function isCoinAssigned(
    rules: CoinRewardRule[],
    tokenKey: string,
    patternId: string,
    toyId: string | null,
  ): boolean {
    const rule = rules.find(
      (r) =>
        r.patternId === patternId &&
        r.tokenAddress.toLowerCase() === tokenKey &&
        r.enabled,
    )
    if (!rule) return false
    if (!toyId) return rule.toyIds.length === 0
    return rule.toyIds.length === 0 || rule.toyIds.includes(toyId)
  }

  /**
   * Rebuild tip ladders from saved USD ranges for the active tip coin.
   * Call after tip-coin changes so PLSX-sized counts never become eDAI tips.
   */
  studio.rescaleLaddersForTipCoin = function rescaleLaddersForTipCoin(usdPer: number): {
    toys: number
    shortest: number
    longest: number
  } {
    const tipCoin = studio.activeTipCoin()
    const decimals = tipCoin.tokenAddress
      ? studio.decimalsForToken(tipCoin.tokenAddress)
      : 18
    const gLo = studio.state().menuUsdLo || DEFAULT_USD_TIP_LO
    const gHi = Math.max(gLo, studio.state().menuUsdHi || DEFAULT_USD_TIP_HI)
    const gTokenLo = usdTargetToTokenAmount(gLo, usdPer, decimals)
    const gTokenHi = usdTargetToTokenAmount(gHi, usdPer, decimals)
    if (gTokenLo == null || gTokenHi == null) {
      return { toys: 0, shortest: 0, longest: 0 }
    }
    studio.state().patternPrices = ladderPricesFromRange(
      gTokenLo,
      gTokenHi,
      studio.menuDurationBounds(null),
    )

    let toyMap = { ...(studio.state().toyPatternPrices || {}) }
    const toyUsd = { ...(studio.state().toyMenuUsd || {}) }
    const fitToys = studio.ctx.menuFitToys() || []
    const toyIds = new Set([
      ...Object.keys(toyMap),
      ...Object.keys(toyUsd),
      ...(studio.activePatternToyId ? [studio.activePatternToyId] : []),
      ...(fitToys.map((t) => t.id).filter(Boolean) as string[]),
    ])
    let toys = 0
    for (const toyId of toyIds) {
      const range = toyUsd[toyId] || { lo: gLo, hi: gHi }
      const lo = usdTargetToTokenAmount(range.lo, usdPer, decimals)
      const hi = usdTargetToTokenAmount(
        Math.max(range.lo, range.hi),
        usdPer,
        decimals,
      )
      if (lo == null || hi == null) continue
      const toy = fitToys.find((t) => t.id === toyId) || null
      toyMap = setToyPatternLadder(
        toyMap,
        toyId,
        ladderPricesFromRange(lo, hi, studio.menuDurationBounds(toy)),
      )
      toyUsd[toyId] = { lo: range.lo, hi: Math.max(range.lo, range.hi) }
      toys++
    }
    studio.state().toyPatternPrices = toyMap
    studio.state().toyMenuUsd = toyUsd
    studio.ctx.saveSettings({
      ...studio.ctx.readForm(),
      patternPrices: studio.state().patternPrices,
      toyPatternPrices: studio.state().toyPatternPrices,
      toyMenuUsd: studio.state().toyMenuUsd,
      menuUsdLo: gLo,
      menuUsdHi: gHi,
    })
    studio.invalidateUsdTargetSheetCache()
    studio.syncAllPaintedCoinRulesFromMenus()
    return { toys, shortest: gTokenLo, longest: gTokenHi }
  }

  /**
   * Scale one toy (or the shared menu) from a USD tip range.
   * Same work as the Scale menu button.
   */
  studio.applyUsdScale = function applyUsdScale(opts: {
    toyId?: string
    usdLo: number
    usdHi: number
    usdPer: number
  }): boolean {
    const { usdLo, usdHi, usdPer } = opts
    if (
      !Number.isFinite(usdLo) ||
      usdLo <= 0 ||
      !Number.isFinite(usdHi) ||
      usdHi <= 0 ||
      !Number.isFinite(usdPer) ||
      usdPer <= 0
    ) {
      return false
    }
    const tipCoin = studio.activeTipCoin()
    const decimals = tipCoin.tokenAddress
      ? studio.decimalsForToken(tipCoin.tokenAddress)
      : 18
    const lo = usdTargetToTokenAmount(usdLo, usdPer, decimals)
    const hi = usdTargetToTokenAmount(usdHi, usdPer, decimals)
    if (lo == null || hi == null) return false
    const toyId = opts.toyId || ''
    const toy =
      (toyId && (studio.ctx.menuFitToys() || []).find((t) => t.id === toyId)) || null
    const ladder = ladderPricesFromRange(lo, hi, studio.menuDurationBounds(toy))
    if (toyId) {
      studio.state().toyPatternPrices = setToyPatternLadder(
        studio.state().toyPatternPrices || {},
        toyId,
        ladder,
      )
      studio.state().toyMenuUsd = {
        ...(studio.state().toyMenuUsd || {}),
        [toyId]: { lo: usdLo, hi: usdHi },
      }
      studio.ctx.saveSettings({
        ...studio.ctx.readForm(),
        toyPatternPrices: studio.state().toyPatternPrices,
        toyMenuUsd: studio.state().toyMenuUsd,
      })
    } else {
      studio.state().patternPrices = ladder
      studio.state().menuUsdLo = usdLo
      studio.state().menuUsdHi = usdHi
      studio.ctx.saveSettings({
        ...studio.ctx.readForm(),
        patternPrices: studio.state().patternPrices,
        menuUsdLo: usdLo,
        menuUsdHi: usdHi,
      })
    }
    studio.invalidateUsdTargetSheetCache()
    studio.syncPaintedCoinRulesForScale(toyId || undefined)
    return true
  }

  /**
   * Keep tip ladders aligned to the USD Low/High for patterns actually on the
   * tip menu (not the full catalog). Fixes dust tips and stale mid-menu floors
   * (e.g. cheapest card stuck near $25 while Low says $3.69).
   */
  studio.ensureUsdScaledLadders = function ensureUsdScaledLadders(usdPer: number | null | undefined): boolean {
    if (usdPer == null || !Number.isFinite(usdPer) || usdPer <= 0) return false
    const gLo = studio.state().menuUsdLo || DEFAULT_USD_TIP_LO
    const gHi = Math.max(gLo, studio.state().menuUsdHi || DEFAULT_USD_TIP_HI)
    const menuFloorUsd = (
      toy: CapabilitySource | null,
      prices: Record<string, number>,
      toyId?: string,
    ) => {
      const menu = toy
        ? patternsForToyMenu(toy, {
            disabled: studio.state().disabledPatterns,
            featured: studio.state().featuredPatterns,
            includeDisabled: false,
          })
        : patternsForSharedMenu({
            disabled: studio.state().disabledPatterns,
            featured: studio.state().featuredPatterns,
            includeDisabled: false,
          })
      let min = Infinity
      for (const p of menu) {
        const n = patternToyPrice(
          p.id,
          prices,
          studio.state().toyPatternPrices || {},
          toyId,
        )
        if (Number.isFinite(n) && n >= 0 && n < min) min = n
      }
      if (!Number.isFinite(min)) {
        min = menuBaseFromPrices(prices)
      }
      return min * usdPer
    }
    const needsScale = (
      toy: CapabilitySource | null,
      prices: Record<string, number>,
      usdLo: number,
      toyId?: string,
    ) => {
      const floor = menuFloorUsd(toy, prices, toyId)
      if (!Number.isFinite(floor) || floor <= 0) return true
      // Dust vs Low, or cheapest menu card sitting well above Low.
      return floor < usdLo * 0.25 || floor > usdLo * 1.35
    }
    let changed = false
    const toys = (studio.ctx.menuFitToys() || []).filter((t) => Boolean(t.id))
    if (!toys.length) {
      if (needsScale(null, studio.state().patternPrices, gLo)) {
        changed = studio.applyUsdScale({ usdLo: gLo, usdHi: gHi, usdPer }) || changed
      }
      return changed
    }
    for (const toy of toys) {
      const id = toy.id!
      const range = studio.state().toyMenuUsd?.[id] || { lo: gLo, hi: gHi }
      const lo = range.lo || gLo
      const hi = Math.max(lo, range.hi || gHi)
      const ladder = studio.state().toyPatternPrices?.[id]
      const effective =
        ladder && Object.keys(ladder).length ? ladder : studio.state().patternPrices
      if (!needsScale(toy, effective, lo, id)) continue
      changed =
        studio.applyUsdScale({ toyId: id, usdLo: lo, usdHi: hi, usdPer }) || changed
    }
    // Shared catalog dust still feeds new toys that fall back to it.
    if (needsScale(null, studio.state().patternPrices, gLo)) {
      changed = studio.applyUsdScale({ usdLo: gLo, usdHi: gHi, usdPer }) || changed
    }
    return changed
  }

}
