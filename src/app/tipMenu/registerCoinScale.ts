// @ts-nocheck — mechanical peel; behavior matches tipMenuStudio monolith.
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


/** USD scale + ladder sync for tip-menu studio coin matrix. */
export function registerCoinScale(studio: TipMenuStudioBag): void {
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
