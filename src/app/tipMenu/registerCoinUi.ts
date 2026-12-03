// @ts-nocheck — mechanical peel; behavior matches tipMenuStudio monolith.
import { CHAINS } from '../../chain/config'
import {
  coinRewardRulesForPattern,
  coinColorHue,
  coinPaintSkin,
  toggleCoinRewardAssignment,
  upsertCoinRewardRules,
  type CoinRewardRule,
} from '../../state/coinRewards'

import { shortToyLabel } from '../../utils/toySilhouettes'
import {
  patternFitsToy,
  type CapabilitySource,
} from '../../utils/patternFit'

import {
  getPattern,
  patternNeeds,
  type PatternId,
} from '../../utils/patterns'

import {
  patternsForSharedMenu,
  patternsForToyMenu,
} from '../../utils/pricing'

import {
  ensureUsdQuotesForTokens,
  formatUsdApprox,
  isApproxUsdStable,
  peekUsdPerTipUnit,
} from '../../utils/tipUsd'


import type { TipMenuStudioBag } from './studioState'
import { NATIVE_COIN_KEY } from './studioState'

export function registerCoinUi(studio: TipMenuStudioBag): void {
  studio.selectTipCoin = function selectTipCoin(tokenAddress: string) {
    const tokenEl = document.getElementById('token') as HTMLInputElement | null
    const decEl = document.getElementById('token-dec') as HTMLInputElement | null
    const symEl = document.getElementById('token-sym') as HTMLInputElement | null
    const labelEl = document.getElementById('token-label') as HTMLInputElement | null
    const key = tokenAddress.trim().toLowerCase()
    const prevKey = (studio.state().tokenAddress || '').trim().toLowerCase()

    if (!key) {
      const chain = CHAINS[studio.state().chainKey]
      studio.state().tokenAddress = ''
      studio.state().tokenSymbol = chain.symbol
      studio.state().tokenDecimals = chain.chain.nativeCurrency.decimals ?? 18
      if (tokenEl) tokenEl.value = ''
      if (symEl) symEl.value = chain.symbol
      if (decEl) decEl.value = String(studio.state().tokenDecimals)
      if (labelEl) labelEl.value = ''
      studio.ctx.saveSettings({
        ...studio.ctx.readForm(),
        tokenAddress: '',
        tokenSymbol: studio.state().tokenSymbol,
        tokenDecimals: studio.state().tokenDecimals,
      })
    } else {
      const saved = (studio.state().savedTokens || []).find(
        (t) => t.address.toLowerCase() === key,
      )
      const symbol = saved?.symbol || studio.state().tokenSymbol || 'TOKEN'
      const decimals = saved?.decimals ?? studio.state().tokenDecimals ?? 18
      const label = saved?.label || ''
      studio.state().tokenAddress = saved?.address || tokenAddress
      studio.state().tokenSymbol = symbol
      studio.state().tokenDecimals = decimals
      if (tokenEl) tokenEl.value = studio.state().tokenAddress
      if (symEl) symEl.value = symbol
      if (decEl) decEl.value = String(decimals)
      if (labelEl) labelEl.value = label
      studio.ctx.saveSettings({
        ...studio.ctx.readForm(),
        tokenAddress: studio.state().tokenAddress,
        tokenSymbol: symbol,
        tokenDecimals: decimals,
      })
    }

    const tipCoin = studio.activeTipCoin()
    const label = tipCoin.display || CHAINS[studio.state().chainKey].symbol
    const finish = (note: string) => {
      studio.setCoinMatrixStatus(note)
      studio.paintCoinPrice()
      studio.paintPatterns()
      studio.ctx.paintSession()
    }

    if (key === prevKey) {
      finish(`Active tip coin: ${label}`)
      return
    }

    void (async () => {
      const quotes = await ensureUsdQuotesForTokens([
        tipCoin.tokenAddress || '',
      ])
      const quoteKey = (tipCoin.tokenAddress || '').trim().toLowerCase()
      const usdPer =
        quotes[quoteKey] ??
        peekUsdPerTipUnit(tipCoin) ??
        (isApproxUsdStable(tipCoin.tokenAddress) ? 1 : null)
      if (usdPer == null || !Number.isFinite(usdPer) || usdPer <= 0) {
        finish(
          `Active tip coin: ${label} · ${studio.noPriceDetectedNote(label)}`,
        )
        return
      }
      studio.paintedUsdKey = `${tipCoin.tokenAddress || ''}|${tipCoin.symbol}|${tipCoin.display}`
      studio.paintedUsdPerUnit = usdPer
      const scaled = studio.rescaleLaddersForTipCoin(usdPer)
      finish(
        `Active tip coin: ${label} · ladders rescaled (≈ ${scaled.shortest.toLocaleString()}–${scaled.longest.toLocaleString()} ${label})`,
      )
    })()
  }

  studio.renderPriceChip = function renderPriceChip(
    coin: { key: string; label: string; tokenAddress: string },
    usd: number | null | undefined,
  ) {
    const chip = document.createElement('button')
    chip.type = 'button'
    const skin = coinPaintSkin(coin.tokenAddress)
    chip.className = `menu-coin-price-chip coin-skin-${skin}`
    chip.style.setProperty('--coin-hue', String(coinColorHue(coin.tokenAddress)))
    const picked = studio.selectedCoinKeys.has(coin.key)
    if (picked) chip.classList.add('is-picked')
    chip.setAttribute('aria-pressed', picked ? 'true' : 'false')
    chip.textContent =
      usd != null
        ? `${coin.label} · $${formatUsdApprox(usd)}`
        : `${coin.label} · …`
    chip.title =
      usd != null
        ? picked
          ? `1 ${coin.label} ≈ $${formatUsdApprox(usd)} · click to unselect`
          : `1 ${coin.label} ≈ $${formatUsdApprox(usd)} · click to select`
        : `Fetching ${coin.label} price…`
    chip.addEventListener('click', () => studio.togglePaintCoin(coin))
    if (!studio.canRemoveBoardCoin(coin)) return chip
    const wrap = document.createElement('div')
    wrap.className = 'menu-coin-price-chip-wrap'
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'menu-coin-chip-remove'
    remove.setAttribute('aria-label', `Remove ${coin.label}`)
    remove.title = `Remove ${coin.label}`
    remove.textContent = '×'
    remove.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      studio.hideBoardCoin(coin)
    })
    wrap.append(chip, remove)
    return wrap
  }

  studio.renderSuggestionSelect = function renderSuggestionSelect(
    coins: Array<{ key: string; label: string; tokenAddress: string }>,
    usdFor: (coin: { key: string; tokenAddress: string }) => number | null | undefined,
  ) {
    const wrap = document.createElement('label')
    wrap.className = 'menu-coin-suggest'
    const cap = document.createElement('span')
    cap.className = 'visually-hidden'
    cap.textContent = 'Suggested tokens'
    const sel = document.createElement('select')
    sel.id = 'menu-coin-suggest'
    sel.setAttribute('aria-label', 'Suggested tokens')
    const placeholder = document.createElement('option')
    placeholder.value = ''
    placeholder.textContent = 'Suggestions…'
    sel.append(placeholder)
    for (const coin of coins) {
      const opt = document.createElement('option')
      opt.value = coin.key || NATIVE_COIN_KEY
      const usd = usdFor(coin)
      opt.textContent =
        usd != null
          ? `${coin.label} · $${formatUsdApprox(usd)}`
          : `${coin.label} · …`
      sel.append(opt)
    }
    sel.addEventListener('change', () => {
      const raw = sel.value
      sel.value = ''
      if (!raw) return
      const key = raw === NATIVE_COIN_KEY ? '' : raw
      let coin = studio.coinsForPriceBoard().find((c) => c.key === key)
      if (!coin) {
        coin = studio.coinsForSuggestionMenu().find((c) => c.key === key)
        if (!coin) return
        studio.restoreHiddenBoardCoin(coin)
        coin = studio.coinsForPriceBoard().find((c) => c.key === key) || coin
      }
      if (coin && !studio.selectedCoinKeys.has(coin.key)) studio.togglePaintCoin(coin)
    })
    wrap.append(cap, sel)
    return wrap
  }

  studio.togglePaintCoin = function togglePaintCoin(coin: {
    key: string
    label: string
    tokenAddress: string
  }) {
    // Whitelist change auto-splits tip coins across toy tabs:
    // 1 coin → every toy, 2 coins → half each, and so on.
    if (studio.selectedCoinKeys.has(coin.key)) {
      studio.selectedCoinKeys.delete(coin.key)
      studio.clearPaintForCoin(coin.key)
      if (!studio.selectedCoinKeys.size) {
        // Last chip off — nothing may stay painted, orphans included.
        studio.clearAllPaint()
        studio.setCoinMatrixStatus(`Cleared ${coin.label} — no coins selected`)
      } else {
        studio.distributeWhitelistAcrossToys()
      }
    } else {
      studio.selectedCoinKeys.add(coin.key)
      studio.distributeWhitelistAcrossToys()
    }
    studio.persistPaintWhitelist()
    studio.updatePaintHint()
    studio.paintCoinPrice()
    studio.paintPatterns()
    studio.ctx.paintSession()
  }

  /**
   * Split menu toys evenly across the current whitelist.
   * One coin paints every toy; two coins split ~half/~half; etc.
   */
  studio.distributeWhitelistAcrossToys = function distributeWhitelistAcrossToys() {
    const coins = studio.selectedPaintCoins()
    const toys = (studio.ctx.menuFitToys() || []).filter((t) => Boolean(t.id))
    if (!coins.length) return

    if (!toys.length) {
      // No toy tabs yet — paint the shared (pattern-wide) menu with the first coin.
      const coin = coins[0]!
      const menu = patternsForSharedMenu({
        disabled: studio.state().disabledPatterns,
        featured: studio.state().featuredPatterns,
        includeDisabled: false,
      })
      const incoming = menu.map((p) => ({
        coin: coin.label,
        tokenAddress: coin.tokenAddress,
        patternId: p.id,
        usdTarget: studio.usdTargetForPattern(p.id, undefined, coin.key),
        enabled: true,
        toyIds: [] as string[],
      }))
      const kept = (studio.state().coinRewardRules || []).filter((rule) =>
        Boolean(rule.toyIds.length),
      )
      studio.persistCoinRules(upsertCoinRewardRules(kept, incoming))
      studio.setCoinMatrixStatus(`${coin.label} → shared menu (${incoming.length} patterns)`)
      return
    }

    const n = coins.length
    const m = toys.length
    const base = Math.floor(m / n)
    const extra = m % n
    const incoming: Array<{
      coin: string
      tokenAddress: string
      patternId: string
      usdTarget: number
      enabled: boolean
      toyIds: string[]
    }> = []
    const summary: string[] = []
    let idx = 0
    for (let c = 0; c < n; c++) {
      const size = base + (c < extra ? 1 : 0)
      const coin = coins[c]!
      const slice = toys.slice(idx, idx + size)
      idx += size
      if (!slice.length) continue
      const names: string[] = []
      for (const toy of slice) {
        const toyId = toy.id!
        names.push(shortToyLabel(toy.name || '', toy.toyType, toyId))
        const menu = patternsForToyMenu(toy, {
          disabled: studio.state().disabledPatterns,
          featured: studio.state().featuredPatterns,
          includeDisabled: false,
        })
        for (const p of menu) {
          incoming.push({
            coin: coin.label,
            tokenAddress: coin.tokenAddress,
            patternId: p.id,
            usdTarget: studio.usdTargetForPattern(p.id, toyId, coin.key),
            enabled: true,
            toyIds: [toyId],
          })
        }
      }
      summary.push(`${coin.label}→${names.join('+') || '—'}`)
    }

    const toyIds = new Set(toys.map((t) => t.id!))
    const whitelisted = new Set(coins.map((c) => c.key))
    const kept: CoinRewardRule[] = []
    for (const rule of studio.state().coinRewardRules || []) {
      if (!rule.toyIds.length) continue // drop shared; toys own the paint now
      // Unselected coins never survive, even on tabs that are closed now.
      if (!whitelisted.has(rule.tokenAddress.trim().toLowerCase())) continue
      const remaining = rule.toyIds.filter((id) => !toyIds.has(id))
      if (remaining.length) kept.push({ ...rule, toyIds: remaining })
    }
    studio.persistCoinRules(upsertCoinRewardRules(kept, incoming))
    studio.setCoinMatrixStatus(
      n === 1
        ? `${coins[0]!.label} on all ${m} toy${m === 1 ? '' : 's'}`
        : `Split ${n} coins · ${summary.join(' · ')}`,
    )
    studio.ctx.showError('')
  }

  studio.paintCoinsOnto = function paintCoinsOnto(
    patternId: PatternId,
    toyId: string | null,
  ): { assigned: boolean; labels: string[] } {
    const coins = studio.selectedPaintCoins()
    if (!coins.length) return { assigned: false, labels: [] }
    let rules = studio.state().coinRewardRules || []
    const allOn = coins.every((c) =>
      studio.isCoinAssigned(rules, c.key, patternId, toyId),
    )
    const labels: string[] = []
    for (const coin of coins) {
      const on = studio.isCoinAssigned(rules, coin.key, patternId, toyId)
      if (allOn ? on : !on) {
        const next = toggleCoinRewardAssignment(rules, {
          coin: coin.label,
          tokenAddress: coin.tokenAddress,
          patternId,
          usdTarget: studio.usdTargetForPattern(patternId, toyId || undefined, coin.key),
          toyId,
        })
        rules = next.rules
        labels.push(coin.label)
      }
    }
    studio.persistCoinRules(rules)
    return { assigned: !allOn, labels }
  }

  /**
   * Copy each toy’s existing tip-coin paint onto a newly menu’d pattern so
   * Catalog → Add to menu matches neighboring cards.
   */
  studio.inheritCurrencyOntoPattern = function inheritCurrencyOntoPattern(patternId: PatternId) {
    const definition = getPattern(patternId)
    if (!definition) return

    const incoming: Array<{
      coin: string
      tokenAddress: string
      patternId: string
      usdTarget: number
      enabled: boolean
      toyIds: string[]
    }> = []
    const rules = studio.state().coinRewardRules || []
    const toys = (studio.ctx.menuFitToys() || []).filter((t) => Boolean(t.id))

    if (!toys.length) {
      const sharedCoins = new Map<string, CoinRewardRule>()
      for (const rule of rules) {
        if (!rule.enabled || rule.toyIds.length) continue
        const key = rule.tokenAddress.trim().toLowerCase()
        if (!sharedCoins.has(key)) sharedCoins.set(key, rule)
      }
      for (const rule of sharedCoins.values()) {
        const key = rule.tokenAddress.trim().toLowerCase()
        incoming.push({
          coin: rule.coin,
          tokenAddress: rule.tokenAddress,
          patternId,
          usdTarget: studio.usdTargetForPattern(patternId, undefined, key),
          enabled: true,
          toyIds: [],
        })
      }
    } else {
      for (const toy of toys) {
        const toyId = toy.id!
        if (
          !patternFitsToy(patternNeeds(definition), toy, definition.forProducts)
        ) {
          continue
        }
        const coins = new Map<string, CoinRewardRule>()
        for (const rule of rules) {
          if (!rule.enabled || !rule.toyIds.includes(toyId)) continue
          const key = rule.tokenAddress.trim().toLowerCase()
          if (!coins.has(key)) coins.set(key, rule)
        }
        for (const rule of coins.values()) {
          const key = rule.tokenAddress.trim().toLowerCase()
          incoming.push({
            coin: rule.coin,
            tokenAddress: rule.tokenAddress,
            patternId,
            usdTarget: studio.usdTargetForPattern(patternId, toyId, key),
            enabled: true,
            toyIds: [toyId],
          })
        }
      }
    }

    if (!incoming.length) return
    studio.persistCoinRules(upsertCoinRewardRules(rules, incoming))
  }

  studio.paintPatternWithCoin = function paintPatternWithCoin(patternId: PatternId) {
    const coins = studio.selectedPaintCoins()
    const toyId = studio.activePatternToyId || null

    // No paint selection: click again on a painted pattern clears its coins.
    if (!coins.length) {
      const existing = coinRewardRulesForPattern(
        studio.state().coinRewardRules || [],
        patternId,
        toyId || undefined,
      )
      if (existing.length) {
        let rules = studio.state().coinRewardRules || []
        for (const rule of existing) {
          const next = toggleCoinRewardAssignment(rules, {
            coin: rule.coin,
            tokenAddress: rule.tokenAddress,
            patternId,
            usdTarget: rule.usdTarget,
            toyId,
          })
          rules = next.rules
        }
        studio.persistCoinRules(rules)
        studio.setCoinMatrixStatus(`Cleared coin colors from ${patternId}`)
        studio.paintPatterns()
        studio.ctx.paintSession()
        return
      }
      studio.updatePaintHint(
        'No coin selected — click a coin chip above, then click this pattern',
      )
      return
    }

    const { assigned, labels } = studio.paintCoinsOnto(patternId, toyId)
    studio.setCoinMatrixStatus(
      assigned
        ? `${labels.join(', ')} → ${patternId}${toyId ? ' on active toy' : ''}`
        : `Removed ${labels.join(', ')} from ${patternId}`,
    )
    studio.ctx.showError('')
    studio.paintPatterns()
    studio.ctx.paintSession()
  }

  /**
   * Drop paint for these toys (or shared menu when `fitToys` is empty), then
   * write `incoming`. Used by single-coin and All-currencies assign so swapping
   * All → PLS does not leave stacked badges behind.
   */
  studio.replacePaintOnToys = function replacePaintOnToys(
    fitToys: CapabilitySource[],
    incoming: Array<{
      coin: string
      tokenAddress: string
      patternId: string
      usdTarget: number
      enabled: boolean
      toyIds: string[]
    }>,
  ) {
    const toyIds = new Set(
      fitToys.map((t) => t.id).filter((id): id is string => Boolean(id)),
    )
    const kept: CoinRewardRule[] = []
    for (const rule of studio.state().coinRewardRules || []) {
      if (!rule.toyIds.length) {
        // Shared rows only survive when we are painting a toy tab.
        if (toyIds.size) kept.push(rule)
        continue
      }
      if (!toyIds.size) {
        kept.push(rule)
        continue
      }
      const remaining = rule.toyIds.filter((id) => !toyIds.has(id))
      if (remaining.length) kept.push({ ...rule, toyIds: remaining })
    }
    studio.persistCoinRules(upsertCoinRewardRules(kept, incoming))
  }

  /**
   * Dropdown pick: this coin becomes the only paint on the active toy.
   * Replaces other coins instead of stacking a second badge on each pattern.
   */
  studio.assignCurrencyToVisiblePatterns = function assignCurrencyToVisiblePatterns(tokenAddress: string) {
    const key = tokenAddress.trim().toLowerCase()
    const coin = studio.coinsForPriceBoard().find((c) => c.key === key)
    if (!coin || !studio.selectedCoinKeys.has(coin.key)) {
      studio.updatePaintHint(
        'Select coin chips above first — the currency list only shows selected coins',
      )
      return
    }
    // Keep the rest of the whitelist. Dropping it here stranded the other
    // tabs on coins with no chip, so unselecting could never clear them.
    studio.selectedCoinKeys.add(coin.key)
    studio.persistPaintWhitelist()

    // The card lives inside the active tab, so paint that toy only.
    const allToys = (studio.ctx.menuFitToys() || []).filter((t) => Boolean(t.id))
    const active = studio.activePatternToyId
      ? allToys.filter((t) => t.id === studio.activePatternToyId)
      : []
    const fitToys = active.length ? active : studio.activePatternToyId ? [] : allToys
    const incoming: Array<{
      coin: string
      tokenAddress: string
      patternId: string
      usdTarget: number
      enabled: boolean
      toyIds: string[]
    }> = []
    if (!fitToys.length) {
      const menu = patternsForSharedMenu({
        disabled: studio.state().disabledPatterns,
        featured: studio.state().featuredPatterns,
        includeDisabled: false,
      })
      for (const p of menu) {
        incoming.push({
          coin: coin.label,
          tokenAddress: coin.tokenAddress,
          patternId: p.id,
          usdTarget: studio.usdTargetForPattern(p.id, undefined, coin.key),
          enabled: true,
          toyIds: [],
        })
      }
    } else {
      for (const toy of fitToys) {
        const toyId = toy.id!
        const menu = patternsForToyMenu(toy, {
          disabled: studio.state().disabledPatterns,
          featured: studio.state().featuredPatterns,
          includeDisabled: false,
        })
        for (const p of menu) {
          incoming.push({
            coin: coin.label,
            tokenAddress: coin.tokenAddress,
            patternId: p.id,
            usdTarget: studio.usdTargetForPattern(p.id, toyId, coin.key),
            enabled: true,
            toyIds: [toyId],
          })
        }
      }
    }
    studio.replacePaintOnToys(fitToys, incoming)

    const toyLabel = fitToys.length
      ? shortToyLabel(
          fitToys[0]!.name || '',
          fitToys[0]!.toyType,
          fitToys[0]!.id,
        )
      : 'shared menu'
    studio.setCoinMatrixStatus(
      `${coin.label} → ${incoming.length} pattern${
        incoming.length === 1 ? '' : 's'
      } on ${toyLabel}`,
    )
    studio.ctx.showError('')
    // Repaint now — studio.selectTipCoin may wait on a USD quote, and the dropdown
    // should show the new coin immediately.
    studio.paintPatterns()
    studio.updatePaintHint(
      `${coin.label} painted on ${toyLabel} — click a chip again to unselect`,
    )
    studio.selectTipCoin(coin.tokenAddress)
  }

  /**
   * Dropdown: paint every selected whitelist coin onto this toy’s menu
   * patterns (stacked badges — same tip unlocked by any of those coins).
   */
  studio.assignAllCurrenciesToVisiblePatterns = function assignAllCurrenciesToVisiblePatterns() {
    const coins = studio.selectedPaintCoins()
    if (coins.length < 2) {
      studio.updatePaintHint('Select at least two coin chips above for All currencies')
      return
    }

    const allToys = (studio.ctx.menuFitToys() || []).filter((t) => Boolean(t.id))
    const active = studio.activePatternToyId
      ? allToys.filter((t) => t.id === studio.activePatternToyId)
      : []
    const fitToys = active.length ? active : studio.activePatternToyId ? [] : allToys
    const incoming: Array<{
      coin: string
      tokenAddress: string
      patternId: string
      usdTarget: number
      enabled: boolean
      toyIds: string[]
    }> = []

    if (!fitToys.length) {
      const menu = patternsForSharedMenu({
        disabled: studio.state().disabledPatterns,
        featured: studio.state().featuredPatterns,
        includeDisabled: false,
      })
      for (const coin of coins) {
        for (const p of menu) {
          incoming.push({
            coin: coin.label,
            tokenAddress: coin.tokenAddress,
            patternId: p.id,
            usdTarget: studio.usdTargetForPattern(p.id, undefined, coin.key),
            enabled: true,
            toyIds: [],
          })
        }
      }
    } else {
      for (const toy of fitToys) {
        const toyId = toy.id!
        const menu = patternsForToyMenu(toy, {
          disabled: studio.state().disabledPatterns,
          featured: studio.state().featuredPatterns,
          includeDisabled: false,
        })
        for (const coin of coins) {
          for (const p of menu) {
            incoming.push({
              coin: coin.label,
              tokenAddress: coin.tokenAddress,
              patternId: p.id,
              usdTarget: studio.usdTargetForPattern(p.id, toyId, coin.key),
              enabled: true,
              toyIds: [toyId],
            })
          }
        }
      }
    }

    studio.replacePaintOnToys(fitToys, incoming)

    const toyLabel = fitToys.length
      ? shortToyLabel(
          fitToys[0]!.name || '',
          fitToys[0]!.toyType,
          fitToys[0]!.id,
        )
      : 'shared menu'
    const labels = coins.map((c) => c.label).join(', ')
    studio.setCoinMatrixStatus(
      `All currencies (${labels}) → ${toyLabel} · ${incoming.length} coin×pattern rows`,
    )
    studio.ctx.showError('')
    studio.paintPatterns()
    studio.updatePaintHint(
      `All ${coins.length} coins painted on ${toyLabel} — hover a tip field for amounts`,
    )
    // Tip ladder unit stays the first selected coin so Scale menu has a quote.
    studio.selectTipCoin(coins[0]!.tokenAddress)
  }

  /** Badge click toggles this coin on/off for the pattern (stays visible). */
  studio.cycleCoinOnPattern = function cycleCoinOnPattern(patternId: PatternId, tokenKey: string) {
    const toyId = studio.activePatternToyId || null
    const coin = studio.coinsForPriceBoard().find((c) => c.key === tokenKey)
    if (!coin || !studio.selectedCoinKeys.has(coin.key)) return

    const onPattern = coinRewardRulesForPattern(
      studio.state().coinRewardRules || [],
      patternId,
      toyId || undefined,
    )
    const current = onPattern.find(
      (r) => r.tokenAddress.trim().toLowerCase() === tokenKey,
    )
    const usdTarget =
      current?.usdTarget ??
      studio.usdTargetForPattern(patternId, toyId || undefined, coin.key)
    const { rules, assigned } = toggleCoinRewardAssignment(
      studio.state().coinRewardRules || [],
      {
        coin: coin.label,
        tokenAddress: coin.tokenAddress,
        patternId,
        usdTarget,
        toyId,
      },
    )
    studio.persistCoinRules(rules)
    studio.setCoinMatrixStatus(
      assigned
        ? `On · ${coin.label} on ${patternId}`
        : `Off · ${coin.label} on ${patternId}`,
    )
    studio.ctx.showError('')
    studio.paintPatterns()
    studio.ctx.paintSession()
  }

}
