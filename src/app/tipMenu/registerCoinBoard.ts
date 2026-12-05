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


/** Board chips, hide/restore, and paint whitelist for tip-menu studio. */
export function registerCoinBoard(studio: TipMenuStudioBag): void {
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
}
