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

export function registerPaintMenu(studio: TipMenuStudioBag): void {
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

  studio.paintPatterns = function paintPatterns() {
    studio.restorePaintSelectionFromRules()
    const menuSortEl = studio.$<HTMLSelectElement>('menu-sort')
    const baseEl = studio.$<HTMLInputElement>('menu-base-price')
    fillMenuSortSelect(menuSortEl, studio.state().menuSort)
    const menuToys = toysForTipMenu(studio.ctx.getDeviceToys())
    const selectedIds = studio.ctx.resolvedFilterToyIds(menuToys)
    const fitToys = studio.ctx.menuFitToys()
    if (fitToys?.length) {
      const ids = fitToys.map((t) => t.id).filter(Boolean) as string[]
      if (!ids.includes(studio.activePatternToyId)) {
        studio.activePatternToyId = ids[0] || ''
      }
    } else {
      studio.activePatternToyId = ''
    }
    studio.paintToolsCardLabels(fitToys)

    paintMenuToyTicks(
      studio.$('menu-toy-ticks'),
      {
        toys: menuToys,
        selectedIds,
      },
      (nextIds) => {
        const prev = new Set(selectedIds)
        const added = nextIds.find((id) => !prev.has(id))
        const removed = selectedIds.find((id) => !nextIds.includes(id))
        const label = added
          ? shortToyLabel(
              menuToys.find((t) => t.id === added)?.name || '',
              menuToys.find((t) => t.id === added)?.toyType,
              added,
            )
          : ''
        studio.runToyMenuWork(
          added ? `Loading ${label || 'toy'}…` : 'Updating toys…',
          () => {
        studio.state().menuFilterToyIds = nextIds
            if (added) studio.activePatternToyId = added
            else if (!nextIds.includes(studio.activePatternToyId)) {
              studio.activePatternToyId = nextIds[0] || ''
            }
        studio.ctx.saveSettings({
          ...studio.ctx.readForm(),
          menuFilterToyIds: studio.state().menuFilterToyIds,
        })
            // New/removed tabs reshuffle the whitelist split across toys.
            if (studio.selectedCoinKeys.size && (added || removed)) {
              studio.distributeWhitelistAcrossToys()
            }
        studio.paintPatterns()
          },
        )
      },
    )

    const tipCoin = studio.activeTipCoin()
    const usdPer =
      studio.paintedUsdKey ===
      `${tipCoin.tokenAddress || ''}|${tipCoin.symbol}|${tipCoin.display}`
        ? studio.paintedUsdPerUnit
        : peekUsdPerTipUnit(tipCoin)
    // Catalog defaults (500 PLS ≈ dust) vs $3.69 placeholders — scale without a click.
    if (usdPer != null) studio.ensureUsdScaledLadders(usdPer)
    const topEl = studio.$<HTMLInputElement>('menu-top-price')
    const toyId = studio.activePatternToyId || ''
    const toyUsd = toyId ? studio.state().toyMenuUsd?.[toyId] : undefined
    const usdLo = toyUsd?.lo || studio.state().menuUsdLo || DEFAULT_USD_TIP_LO
    const usdHi = toyUsd?.hi || studio.state().menuUsdHi || DEFAULT_USD_TIP_HI
    const toyLadder = toyId
      ? studio.state().toyPatternPrices?.[toyId]
      : undefined
    const scalePrices =
      toyLadder && Object.keys(toyLadder).length
        ? toyLadder
        : studio.state().patternPrices
    const tokenLo = menuBaseFromPrices(scalePrices)
    const tokenHi = menuTopFromPrices(scalePrices)
    // These inputs are the operator's USD intent, not a readout of the ladder.
    if (document.activeElement !== baseEl) {
      baseEl.value = studio.formatUsdScaleInput(usdLo)
    }
    if (document.activeElement !== topEl) {
      topEl.value = studio.formatUsdScaleInput(usdHi)
    }
    baseEl.placeholder = studio.formatUsdScaleInput(DEFAULT_USD_TIP_LO)
    topEl.placeholder = studio.formatUsdScaleInput(DEFAULT_USD_TIP_HI)
    const maxVibeEl = studio.$<HTMLInputElement>('menu-max-vibe')
    const maxVibeOut = studio.$<HTMLOutputElement>('menu-max-vibe-val')
    const maxVibe = resolveToyMaxVibe(toyId || undefined, studio.state())
    if (document.activeElement !== maxVibeEl) {
      maxVibeEl.value = String(maxVibe)
    }
    maxVibeOut.textContent = `${maxVibe}/8`
    maxVibeEl.title = toyId
      ? `Pattern peaks never exceed ${maxVibe}/8 on this toy`
      : `Pattern peaks never exceed ${maxVibe}/8 on the shared menu`
    const toyScope = toyId ? 'this toy' : 'the shared menu'
    baseEl.title =
      usdPer == null
        ? studio.noPriceDetectedNote(tipCoin.display)
        : `Shortest tip is ~${tokenLo.toLocaleString()} ${tipCoin.display} (${toyScope}). Scales from the USD range automatically.`
    topEl.title =
      usdPer == null
        ? studio.noPriceDetectedNote(tipCoin.display)
        : `Longest tip is ~${tokenHi.toLocaleString()} ${tipCoin.display} (${toyScope}). Scales from the USD range automatically.`

    const modified = new Set(Object.keys(studio.state().patternOverrides))
    const assignBadges: Record<
      string,
      Array<{
        key: string
        label: string
        hue: number
        skin: string
        on: boolean
        usdTarget?: number
        amount?: number | null
      }>
    > = {}
    const catalog = studio.selectedPaintCoins()
    const badgeQuoteAddrs: string[] = catalog.map((c) => c.tokenAddress)
    const catalogQuotes = peekUsdQuoteMap(badgeQuoteAddrs)
    for (const p of PATTERNS) {
      if (!catalog.length) continue
      const rows = coinRewardRulesForPattern(
        studio.state().coinRewardRules || [],
        p.id,
        studio.activePatternToyId || undefined,
      )
      const assigned = new Map(
        rows.map((rule) => [rule.tokenAddress.trim().toLowerCase(), rule]),
      )
      assignBadges[p.id] = catalog.map((coin) => {
        const rule = assigned.get(coin.key)
        const usdTarget =
          rule?.usdTarget ??
          studio.usdTargetForPattern(p.id, studio.activePatternToyId || undefined, coin.key)
        const usdPer = catalogQuotes[coin.key] ?? null
        return {
          key: coin.key,
          label: coin.label,
          hue: coinColorHue(coin.tokenAddress),
          skin: coinPaintSkin(coin.tokenAddress),
          on: Boolean(rule),
          usdTarget,
          amount: usdTargetToTokenAmount(
            usdTarget,
            usdPer,
            studio.decimalsForToken(coin.tokenAddress),
          ),
        }
      })
    }
    if (badgeQuoteAddrs.length) {
      void ensureUsdQuotesForTokens(badgeQuoteAddrs).then((next) => {
        let missing = false
        for (const rows of Object.values(assignBadges)) {
          for (const b of rows) {
            if (b.amount != null) continue
            const usdPer = next[b.key] ?? peekUsdQuoteMap([b.key])[b.key]
            if (usdPer == null) continue
            missing = true
            break
          }
          if (missing) break
        }
        if (missing) studio.paintPatterns()
      })
    }
    const paintKeys = studio.selectedCoinKeys
    const paintHue =
      paintKeys.size > 0
        ? coinColorHue(
            studio.coinsForPriceBoard().find((c) => paintKeys.has(c.key))
              ?.tokenAddress,
          )
        : null

    /**
     * Only toys named on a rule are painted — a pattern-wide rule (empty
     * toyIds) belongs to the shared menu, not to every tab.
     * Color = majority ERC-20 on that toy (native PLS rows are ignored) so
     * cycling one pattern badge does not recolor the tools card.
     */
    const toyPaint: Record<
      string,
      { key: string; hue: number; skin: string }
    > = {}
    for (const toy of fitToys || []) {
      if (!toy.id) continue
      const rules = (studio.state().coinRewardRules || []).filter(
        (r) => r.enabled && r.toyIds.includes(toy.id!),
      )
      if (!rules.length) continue
      const tally = new Map<string, { count: number; rule: (typeof rules)[0] }>()
      for (const rule of rules) {
        const key = rule.tokenAddress.trim().toLowerCase()
        const prev = tally.get(key)
        if (prev) prev.count += 1
        else tally.set(key, { count: 1, rule })
      }
      let best: { count: number; rule: (typeof rules)[0] } | null = null
      for (const row of tally.values()) {
        if (
          !best ||
          row.count > best.count ||
          (row.count === best.count &&
            row.rule.tokenAddress.localeCompare(best.rule.tokenAddress) < 0)
        ) {
          best = row
        }
      }
      if (!best) continue
      toyPaint[toy.id] = {
        key: best.rule.tokenAddress.trim().toLowerCase(),
        hue: coinColorHue(best.rule.tokenAddress),
        skin: coinPaintSkin(best.rule.tokenAddress),
      }
    }

    const tools = studio.patternToolsCard()
    if (tools) {
      for (const cls of [...tools.classList]) {
        if (cls === 'is-coin-painted' || cls.startsWith('coin-skin-')) {
          tools.classList.remove(cls)
        }
      }
      const toolsPaint = studio.activePatternToyId
        ? toyPaint[studio.activePatternToyId]
        : undefined
      if (toolsPaint) {
        tools.classList.add('is-coin-painted', `coin-skin-${toolsPaint.skin}`)
        tools.style.setProperty('--coin-hue', String(toolsPaint.hue))
    } else {
        tools.style.removeProperty('--coin-hue')
      }
    }
    const sharedRule = (studio.state().coinRewardRules || []).find(
      (r) => !r.toyIds.length,
    )
    studio.paintCurrencySelect(
      studio.activePatternToyId
        ? (toyPaint[studio.activePatternToyId]?.key ?? null)
        : (sharedRule?.tokenAddress.trim().toLowerCase() ?? null),
      {
        allCurrencies: Boolean(
          studio.activePatternToyId &&
            studio.toyHasAllSelectedCurrencies(studio.activePatternToyId),
        ),
      },
    )

    // Tip field unit follows this toy's majority paint coin when set —
    // otherwise a stale form tip coin (e.g. PUMP) labels a PLS ladder.
    // Native PLS uses key '' — must not treat that as "no paint".
    const tabPaintEntry = studio.activePatternToyId
      ? toyPaint[studio.activePatternToyId]
      : undefined
    const tabPaintCoin =
      tabPaintEntry !== undefined
        ? studio.coinsForPriceBoard().find((c) => c.key === tabPaintEntry.key)
        : undefined
    const tipSymbol = tabPaintCoin?.label || tipCoin.display
    const activeTipKey = (studio.state().tokenAddress || '').trim().toLowerCase()
    const tabPaintKey =
      tabPaintEntry !== undefined ? tabPaintEntry.key : null
    // If the tip coin is still native but this tab is painted with an ERC-20,
    // adopt that coin so ladder amounts leave the old PLS dust scale.
    if (
      tabPaintCoin &&
      tabPaintKey &&
      !activeTipKey &&
      !studio.aligningTipCoin
    ) {
      studio.aligningTipCoin = true
      try {
        studio.selectTipCoin(tabPaintCoin.tokenAddress)
      } finally {
        studio.aligningTipCoin = false
      }
      return
    }

    const { total } = paintPatternList(
      studio.$('pattern-list'),
      {
        selected: studio.state().defaultPattern,
        prices: studio.state().patternPrices,
        toyPrices: studio.state().toyPatternPrices || {},
        ratings: studio.state().patternRatings,
        disabled: studio.state().disabledPatterns,
        featured: studio.state().featuredPatterns,
        sort: studio.state().menuSort,
        modified,
        fitToys,
        activeToyId: studio.activePatternToyId,
        tipSymbol,
        usdPerUnit: usdPer,
        leadCard: studio.patternToolsCard(),
        assign: {
          paintKeys,
          paintHue,
          badges: assignBadges,
          toyPaint,
        },
      },
      {
        onSelect: (id) => {
          studio.state().defaultPattern = id
          studio.ctx.saveSettings({ ...studio.ctx.readForm(), defaultPattern: id })
          studio.paintPatterns()
          studio.ctx.paintSession()
        },
        onRate: (id, stars) => {
          studio.state().patternRatings = { ...studio.state().patternRatings, [id]: stars }
          studio.ctx.saveSettings({
            ...studio.ctx.readForm(),
            patternRatings: studio.state().patternRatings,
          })
          studio.paintPatterns()
        },
        onPrice: (id, price, toyId) => {
          let bumped = 0
          if (toyId) {
            const toy =
              (studio.ctx.menuFitToys() || []).find((t) => t.id === toyId) || null
            const menuIds = (
              toy
                ? patternsForToyMenu(toy, {
                    disabled: studio.state().disabledPatterns,
                    featured: studio.state().featuredPatterns,
                    includeDisabled: false,
                  })
                : []
            ).map((p) => p.id)
            let toyMap = setToyPatternPrice(
              studio.state().toyPatternPrices || {},
              toyId,
              id,
              price,
            )
            const repaired = ensureUniqueEffectiveToySheet(
              studio.state().patternPrices,
              toyMap,
              toyId,
              menuIds.length ? menuIds : [id],
            )
            studio.state().toyPatternPrices = repaired.toyPrices
            bumped = repaired.changed.length
            studio.ctx.saveSettings({
              ...studio.ctx.readForm(),
              toyPatternPrices: studio.state().toyPatternPrices,
            })
          } else {
            const menuIds = patternsForSharedMenu({
              disabled: studio.state().disabledPatterns,
              featured: studio.state().featuredPatterns,
              includeDisabled: false,
            }).map((p) => p.id)
            const draft = { ...studio.state().patternPrices, [id]: price }
            const repaired = repairPatternPriceUniqueness(
              draft,
              menuIds.length ? menuIds : [id],
            )
            studio.state().patternPrices = repaired.prices
            bumped = repaired.changed.length
            studio.ctx.saveSettings({
              ...studio.ctx.readForm(),
              patternPrices: studio.state().patternPrices,
            })
          }
          if (bumped > 1 || (bumped === 1 && price !== patternToyPrice(
            id,
            studio.state().patternPrices,
            studio.state().toyPatternPrices,
            toyId,
          ))) {
            studio.ctx.showError(
              bumped === 1
                ? 'Price nudged so each menu amount stays unique'
                : `Adjusted ${bumped} duplicate menu prices to keep SKUs unique`,
            )
          } else {
            studio.ctx.showError('')
          }
          studio.invalidateUsdTargetSheetCache()
          studio.paintPatterns()
          studio.ctx.paintSession()
        },
        onToggleDisabled: (id, disabled) => {
          const set = new Set(studio.state().disabledPatterns)
          if (disabled) set.add(id)
          else set.delete(id)
          studio.state().disabledPatterns = [...set]
          if (disabled) {
            // Drop paint for patterns taken off the tip menu.
            const next = (studio.state().coinRewardRules || []).filter(
              (r) => r.patternId !== id,
            )
            if (next.length !== (studio.state().coinRewardRules || []).length) {
              studio.persistCoinRules(next)
            }
            if (studio.state().featuredPatterns.includes(id)) {
              studio.state().featuredPatterns = studio.state().featuredPatterns.filter(
                (x) => x !== id,
              )
            }
          }
          studio.ctx.saveSettings({
            ...studio.ctx.readForm(),
            disabledPatterns: studio.state().disabledPatterns,
            featuredPatterns: studio.state().featuredPatterns,
          })
          studio.paintPatterns()
          studio.ctx.paintSession()
          studio.ctx.scheduleStreamMenuPush()
          if (disabled) {
            studio.setCoinMatrixStatus(
              `Removed from tip menu — re-add from Pattern catalog`,
            )
          }
        },
        onToggleFeatured: (id, featured) => {
          const set = new Set(studio.state().featuredPatterns)
          if (featured) set.add(id)
          else set.delete(id)
          studio.state().featuredPatterns = [...set]
          studio.ctx.saveSettings({
            ...studio.ctx.readForm(),
            featuredPatterns: studio.state().featuredPatterns,
          })
          studio.paintPatterns()
          studio.ctx.paintSession()
          studio.ctx.scheduleStreamMenuPush()
        },
        onEdit: (id) => studio.openPatternWizard('edit', id),
        onTest: (id, toyId) => {
          studio.state().defaultPattern = id
          studio.ctx.saveSettings({ ...studio.ctx.readForm(), defaultPattern: id })
          studio.paintPatterns()
          studio.ctx.paintSession()
          void studio.ctx.runPatternTest(1, 0, id, patternLabel(id), toyId)
        },
        onReset: (id) => studio.resetPatternToDefault(id),
        onDelete: (id) => studio.deleteCustomPattern(id),
        onSelectToyTab: (toyId) => {
          if (toyId === studio.activePatternToyId) return
          const label =
            shortToyLabel(
              fitToys?.find((t) => t.id === toyId)?.name || '',
              fitToys?.find((t) => t.id === toyId)?.toyType,
              toyId,
            ) || 'toy'
          studio.runToyMenuWork(`Loading ${label}…`, () => {
            studio.activePatternToyId = toyId
            studio.paintPatterns()
          })
        },
        onRemoveToyTab: (toyId) => {
          const next = selectedIds.filter((id) => id !== toyId)
          studio.runToyMenuWork('Updating toys…', () => {
            studio.state().menuFilterToyIds = next
            if (studio.activePatternToyId === toyId) {
              studio.activePatternToyId = next[0] || ''
            }
            studio.ctx.saveSettings({
              ...studio.ctx.readForm(),
              menuFilterToyIds: studio.state().menuFilterToyIds,
            })
            if (studio.selectedCoinKeys.size) studio.distributeWhitelistAcrossToys()
            studio.paintPatterns()
          })
        },
        onPaintPattern: (id) => studio.paintPatternWithCoin(id),
        onCycleCoinBadge: (patternId, tokenKey) =>
          studio.cycleCoinOnPattern(patternId, tokenKey),
        onBackupToy: (toyId) => studio.backupToyMenuPack(toyId),
        onImportToy: (toyId) => {
          studio.pendingToyPackImportId = toyId
          const input = studio.$<HTMLInputElement>('menu-toy-pack-import')
          input.value = ''
          input.click()
        },
      },
    )

    void total
    studio.ctx.scheduleStreamMenuPush()
    studio.scheduleUsdHoverRefresh()
    studio.paintCoinPrice()
  }
}
