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

export function registerPaintMenuCore(studio: TipMenuStudioBag): void {
  studio.paintCoinPrice = function paintCoinPrice() {
    const pruned = (studio.state().savedTokens || []).filter(
      (t) => !isRetiredTipPreset(t.address),
    )
    if (pruned.length !== (studio.state().savedTokens || []).length) {
      studio.state().savedTokens = pruned
      studio.ctx.saveSettings({ ...studio.ctx.readForm(), savedTokens: pruned })
      for (const key of [...studio.selectedCoinKeys]) {
        if (key && isRetiredTipPreset(key)) {
          studio.selectedCoinKeys.delete(key)
        }
      }
    }
    // Stables tip by USD when selected — they are never paint rows.
    const withoutPaintJunk = (studio.state().coinRewardRules || []).filter(
      (r) => !isStableTipPreset(r.tokenAddress),
    )
    if (withoutPaintJunk.length !== (studio.state().coinRewardRules || []).length) {
      studio.persistCoinRules(withoutPaintJunk)
    }
    const priceEl = document.getElementById('menu-coin-price')
    if (!priceEl) return

    const coins = studio.coinsForPriceBoard()
    const suggestions = studio.coinsForSuggestionMenu()
    const addrs = [
      ...new Set([
        ...coins.map((c) => c.tokenAddress),
        ...suggestions.map((c) => c.tokenAddress),
      ]),
    ]
    const quotes = peekUsdQuoteMap(addrs)

    const fillBoards = (
      usdFor: (coin: { key: string; tokenAddress: string }) => number | null | undefined,
    ) => {
      const board = document.getElementById('menu-coin-price')
      if (!board) return
      board.replaceChildren()
      for (const coin of studio.coinsForFrontChips()) {
        board.append(studio.renderPriceChip(coin, usdFor(coin)))
      }
      const suggestions = studio.coinsForSuggestionMenu()
      if (suggestions.length) {
        board.append(studio.renderSuggestionSelect(suggestions, usdFor))
      }
    }

    fillBoards((coin) => quotes[coin.key])
    studio.updatePaintHint()

    void ensureUsdQuotesForTokens(addrs).then((next) => {
      if (!document.getElementById('menu-coin-price')) return
      const still = studio.coinsForPriceBoard()
      if (
        still.length !== coins.length ||
        still.some((c, i) => c.key !== coins[i]?.key)
      ) {
        studio.paintCoinPrice()
        return
      }
      fillBoards(
        (coin) => next[coin.key] ?? peekUsdQuoteMap([coin.tokenAddress])[coin.key],
      )
    })
  }

  studio.downloadText = function downloadText(filename: string, text: string) {
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  studio.formatUsdScaleInput = function formatUsdScaleInput(usd: number): string {
    if (!Number.isFinite(usd) || usd < 0) return ''
    if (usd >= 1000) return usd.toFixed(0)
    // Tip targets are real dollars — always cents, never dust.
    return usd.toFixed(2)
  }

  studio.activeTipCoin = function activeTipCoin(): TipCoinForUsd & { display: string } {
    const chain = CHAINS[studio.state().chainKey]
    const tokenRaw = studio.state().tokenAddress.trim()
    const hasTipToken = Boolean(tokenRaw && isAddress(tokenRaw))
    if (!hasTipToken) {
      return { symbol: chain.symbol, tokenAddress: null, display: chain.symbol }
    }
    const saved = (studio.state().savedTokens || []).find(
      (t) => t.address.toLowerCase() === tokenRaw.toLowerCase(),
    )
    const display =
      (saved ? tokenDisplayLabel(saved) : '') ||
      studio.ctx.getTokenLabelFieldValue().trim() ||
      studio.ctx.tokenLabelForAddress(tokenRaw) ||
      studio.state().tokenSymbol ||
      'TOKEN'
    return {
      symbol: studio.state().tokenSymbol || display,
      tokenAddress: tokenRaw,
      display,
    }
  }

  studio.scheduleUsdHoverRefresh = function scheduleUsdHoverRefresh() {
    const coin = studio.activeTipCoin()
    const key = `${coin.tokenAddress || ''}|${coin.symbol}|${coin.display}`
    const peek = peekUsdPerTipUnit(coin)
    if (peek != null && (studio.paintedUsdKey !== key || studio.paintedUsdPerUnit !== peek)) {
      studio.paintedUsdKey = key
      studio.paintedUsdPerUnit = peek
      studio.ensureUsdScaledLadders(peek)
      studio.paintPatterns()
      studio.paintCoinPrice()
      return
    }
    void resolveUsdPerTipUnit(coin).then((usd) => {
      if (studio.paintedUsdKey === key && studio.paintedUsdPerUnit === usd) return
      studio.paintedUsdKey = key
      studio.paintedUsdPerUnit = usd
      if (usd != null) studio.ensureUsdScaledLadders(usd)
      studio.paintPatterns()
      studio.paintCoinPrice()
    })
  }

  studio.backupToyMenuPack = function backupToyMenuPack(toyId: string) {
    const menuToys = toysForTipMenu(studio.ctx.getDeviceToys())
    const toy =
      menuToys.find((t) => t.id === toyId) ||
      studio.ctx.getDeviceToys().find((t) => t.id === toyId)
    if (!toy?.id) {
      studio.ctx.showError('Toy not found for backup')
      return
    }
    const label = shortToyLabel(toy.name || '', toy.toyType, toy.id)
    const pack = buildToyMenuPack({
      toy,
      label,
      basePrices: studio.state().patternPrices,
      toyPrices: studio.state().toyPatternPrices || {},
      disabled: studio.state().disabledPatterns,
      featured: studio.state().featuredPatterns,
    })
    downloadToyMenuPack(pack)
    studio.ctx.showError('')
    studio.setCoinMatrixStatus(`Backed up ${pack.items.length} patterns · ${label}`)
  }

  studio.importToyMenuPackFile = function importToyMenuPackFile(file: File, toyId: string) {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const pack = parseToyMenuPack(JSON.parse(String(reader.result || '')))
        const targetLabel =
          shortToyLabel(
            studio.ctx.getDeviceToys().find((t) => t.id === toyId)?.name || '',
            studio.ctx.getDeviceToys().find((t) => t.id === toyId)?.toyType,
            toyId,
          ) || toyId
        const src = pack.label || pack.source.name || 'pack'
        if (
          !confirm(
            `Import “${src}” onto ${targetLabel}?\n\n` +
              `• Applies ${pack.items.length} tip prices to this toy only\n` +
              `• Updates On/Off and Featured for those patterns (shared catalogue flags)\n` +
              `• Does not change other toys’ prices`,
          )
        ) {
          return
        }
        const result = applyToyMenuPack(pack, toyId, {
          toyPatternPrices: studio.state().toyPatternPrices || {},
          disabledPatterns: studio.state().disabledPatterns,
          featuredPatterns: studio.state().featuredPatterns,
        })
        studio.state().toyPatternPrices = result.toyPatternPrices
        studio.state().disabledPatterns = result.disabledPatterns
        studio.state().featuredPatterns = result.featuredPatterns
        studio.ctx.saveSettings({
          ...studio.ctx.readForm(),
          toyPatternPrices: studio.state().toyPatternPrices,
          disabledPatterns: studio.state().disabledPatterns,
          featuredPatterns: studio.state().featuredPatterns,
        })
        studio.paintPatterns()
        studio.ctx.paintSession()
        studio.ctx.showError('')
        studio.setCoinMatrixStatus(
            `Imported ${result.applied} prices onto ${targetLabel}` +
            (result.skipped
              ? ` · ${result.skipped} unknown patterns skipped`
              : ''),
        )
      } catch (e) {
        studio.ctx.showError(e instanceof Error ? e.message : String(e))
      }
    }
    reader.onerror = () => studio.ctx.showError('Could not read file')
    reader.readAsText(file)
  }

  /**
   * The tools tile lives in markup so its buttons keep their listeners, but the
   * grid re-render detaches it — hold the node instead of re-querying by id.
   */
  studio.patternToolsCard = function patternToolsCard(): HTMLElement | null {
    if (!studio.toolsCard) {
      studio.toolsCard = document.getElementById('menu-pattern-tools-card')
    }
    return studio.toolsCard
  }

  /**
   * `activeKey` is the coin this tab is already set to ('' = native, null =
   * unpainted). The select shows it so auto-assign is visible here too.
   */
  studio.paintCurrencySelect = function paintCurrencySelect(
    activeKey: string | null,
    opts?: { allCurrencies?: boolean },
  ) {
    const currency = studio.$<HTMLSelectElement>('menu-tip-currency')
    const coins = studio.selectedPaintCoins()
    const optionValue = (key: string) => key || 'native'
    currency.replaceChildren()
    const canClear = activeKey !== null || Boolean(opts?.allCurrencies)
    if (!coins.length && !canClear) {
      const opt = document.createElement('option')
      opt.value = ''
      opt.textContent = 'Select coins above'
      currency.append(opt)
      currency.disabled = true
      return
    }
    currency.disabled = false
    const placeholder = document.createElement('option')
    placeholder.value = ''
    placeholder.textContent = coins.length
      ? 'Select coin'
      : 'Select coins above'
    currency.append(placeholder)
    for (const coin of coins) {
      const opt = document.createElement('option')
      opt.value = optionValue(coin.key)
      opt.textContent = coin.label
      currency.append(opt)
    }
    if (coins.length >= 2) {
      const all = document.createElement('option')
      all.value = '__all__'
      all.textContent = 'All currencies'
      all.title =
        'Paint every selected whitelist coin onto this toy’s tip menu patterns'
      currency.append(all)
    }
    if (canClear) {
      const clear = document.createElement('option')
      clear.value = '__clear__'
      clear.textContent = 'Clear tip coins on this toy'
      currency.append(clear)
    }
    // Show All / the coin this tab already carries.
    if (opts?.allCurrencies && coins.length >= 2) {
      currency.value = '__all__'
      return
    }
    const onList = activeKey !== null && coins.some((c) => c.key === activeKey)
    currency.value = onList ? optionValue(activeKey!) : ''
  }

  studio.toyHasAllSelectedCurrencies = function toyHasAllSelectedCurrencies(toyId: string): boolean {
    const coins = studio.selectedPaintCoins()
    if (coins.length < 2 || !toyId) return false
    const rules = enabledCoinRewardRules(studio.state().coinRewardRules || [])
    return coins.every((coin) =>
      rules.some(
        (r) =>
          r.tokenAddress.trim().toLowerCase() === coin.key &&
          r.toyIds.includes(toyId),
      ),
    )
  }

  studio.paintToolsCardLabels = function paintToolsCardLabels(fitToys: CapabilitySource[] | null) {
    const active =
      (fitToys || []).find((t) => t.id === studio.activePatternToyId) || null
    const name = active
      ? shortToyLabel(active.name || '', active.toyType, active.id)
      : ''
    const set = (
      id: string,
      base: string,
      aria: string,
      withToy = false,
    ) => {
      const el = document.getElementById(id)
      if (el) el.textContent = withToy && name ? `${base} - ${name}` : base
      const inputId =
        id === 'menu-tools-currency-label'
          ? 'menu-tip-currency'
          : id === 'menu-tools-lo-label'
            ? 'menu-base-price'
            : id === 'menu-tools-hi-label'
              ? 'menu-top-price'
              : 'menu-max-vibe'
      const control = document.getElementById(inputId)
      if (control) {
        control.setAttribute(
          'aria-label',
          name ? `${aria} for ${name}` : aria,
        )
      }
    }
    set('menu-tools-currency-label', 'Currency', 'Tip coin', true)
    set('menu-tools-lo-label', 'Low', 'Lowest tip in USD')
    set('menu-tools-hi-label', 'High', 'Highest tip in USD')
    set(
      'menu-tools-max-vibe-label',
      'Max vibe',
      'Maximum vibration strength',
      true,
    )
  }

  studio.setToyMenuBusy = function setToyMenuBusy(on: boolean, note = 'Loading…') {
    const block = document.querySelector('.menu-catalog-block')
    block?.classList.toggle('is-busy', on)
    block?.setAttribute('aria-busy', on ? 'true' : 'false')
    const el = document.getElementById('menu-toy-loading')
    if (el) {
      el.hidden = !on
      const text = el.querySelector('.menu-toy-loading-text')
      if (text) text.textContent = note
    }
    const search = document.getElementById(
      'menu-toy-search',
    ) as HTMLInputElement | null
    if (search) search.disabled = on
  }

  /**
   * Pattern cards rebuild on the main thread (100+ SVGs). Show the spinner
   * for a frame first so adding the 3rd/4th toy does not feel frozen.
   */
  studio.runToyMenuWork = function runToyMenuWork(note: string, work: () => void) {
    studio.setToyMenuBusy(true, note)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        try {
          work()
        } finally {
          studio.setToyMenuBusy(false)
        }
      })
    })
  }
}
