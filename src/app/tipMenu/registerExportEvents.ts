// @ts-nocheck — mechanical peel; behavior matches tipMenuStudio monolith.
import { isAddress } from 'viem'
import { fanSafeCreatorWalletUri } from '../../utils/fanQr'
import { tryBuildTipPaymentUri } from '../../utils/eip681'
import { CHAINS } from '../../chain/config'
import {
  type Saved,
  clampMenuMaxVibe,
} from '../../state/settings'

import {
  exportCoinRewardCsv,
  parseCoinRewardCsv,
  starterCoinRewardCsv,
  usdTargetToTokenAmount,
} from '../../state/coinRewards'

import {
  tokenDisplayLabel,
} from '../../state/tokens'

import {
  vizStepsForPattern,
} from '../../ui/patternViz'

import { shortToyLabel } from '../../utils/toySilhouettes'
import {
  familyLabel,
  patternFamily,
  toyChannelLabels,
} from '../../utils/patternFit'

import {
  patternMotorLanes,
  patternNeeds,
  PATTERNS,
} from '../../utils/patterns'

import {
  isMenuSort,
  applyUniqueSkuAmounts,
  patternToyPrice,
  patternsForToyMenu,
} from '../../utils/pricing'

import {
  formatUsdApprox,
  peekUsdPerTipUnit,
} from '../../utils/tipUsd'

import {
  exportTipMenuJpg,
  type MenuExportOrientation,
  type TipMenuExportInput,
} from '../../utils/exportTipMenuJpg'
import { exportTipMenuHtml } from '../../utils/exportTipMenuHtml'
import { onBackdropDismiss } from '../../utils/backdropDismiss'
import { toysForTipMenu, importLinkedFilterIds } from '../../utils/tipFilterToys'
import { APP_NAME, APP_SLUG } from '../../version'


import type { TipMenuStudioBag } from './studioState'

export function registerExportEvents(studio: TipMenuStudioBag): void {
  studio.buildExportPaymentUri = function buildExportPaymentUri(item: {
    price: number
    tokenAddress?: string
    tokenDecimals?: number
    coin?: string
  }): string | undefined {
    const receive = studio.state().receive.trim()
    if (!receive || !isAddress(receive)) return undefined
    const chain = CHAINS[studio.state().chainKey]
    const tokenRaw = (item.tokenAddress || studio.state().tokenAddress || '').trim()
    const decimals =
      item.tokenDecimals ??
      (tokenRaw && isAddress(tokenRaw)
        ? studio.decimalsForToken(tokenRaw)
        : (chain.chain.nativeCurrency.decimals ?? 18))
    const uri = tryBuildTipPaymentUri({
      receiveAddress: receive,
      amountHuman: item.price,
      chainId: chain.chain.id,
      decimals,
      tokenAddress: tokenRaw && isAddress(tokenRaw) ? tokenRaw : null,
      tokenSymbol:
        (item.coin || '').trim() ||
        studio.state().tokenSymbol ||
        chain.symbol ||
        null,
      networkName: chain.label,
    })
    if (!uri) return undefined
    return fanSafeCreatorWalletUri(uri, receive)
  }

  studio.buildMenuExportPayload = async function buildMenuExportPayload(): Promise<TipMenuExportInput> {
    // Same filter as the tip menu UI: enabled patterns that fit ticked toys
    const fitToys = studio.ctx.menuFitToys() ?? []
    if (!fitToys.length) {
      throw new Error(
        'No toy selected for the tip menu — search a toy under Toys, then export.',
      )
    }

    const chain = CHAINS[studio.state().chainKey]
    const pool: TipMenuExportInput['items'] = []
    const multiToy = fitToys.length > 1

    for (const toy of fitToys) {
      const toyLabel = shortToyLabel(toy.name || '', toy.toyType, toy.id)
      for (const p of patternsForToyMenu(toy, {
        disabled: studio.state().disabledPatterns,
        featured: studio.state().featuredPatterns,
        includeDisabled: false,
      })) {
        const needs = patternNeeds(p)
        const price = patternToyPrice(
          p.id,
          studio.state().patternPrices,
          studio.state().toyPatternPrices,
          toy.id,
        )
        // Match OBS: skip non-positive amounts (no EIP-681 QR).
        if (!Number.isFinite(price) || price <= 0) continue
        pool.push({
          name: p.name,
          forToy: multiToy ? toyLabel : undefined,
          blurb: (p.blurb || '').trim(),
          timeSec: p.timeSec,
          tag: p.tag || 'other',
          family: familyLabel(patternFamily(needs)),
          strengths: vizStepsForPattern(p),
          motorStrengths: needs.includes('multi')
            ? patternMotorLanes(p, 2)
            : undefined,
          featured: studio.state().featuredPatterns.includes(p.id),
          price,
        })
      }
    }
    pool.sort(
      (a, b) =>
        (a.forToy || '').localeCompare(b.forToy || '') ||
        a.price - b.price ||
        a.name.localeCompare(b.name),
    )

    const dedupedPool = (() => {
      const bySheet = new Map<string, TipMenuExportInput['items']>()
      for (const item of pool) {
        const sheetKey = `${item.forToy || ''}|tip`
        const row = bySheet.get(sheetKey) || []
        row.push(item)
        bySheet.set(sheetKey, row)
      }
      const out: TipMenuExportInput['items'] = []
      for (const row of bySheet.values()) {
        const unique = applyUniqueSkuAmounts(
          row.map((item, index) => ({
            id: `${item.name}|${index}`,
            amount: item.price,
          })),
        )
        const priceById = new Map(unique.map((entry) => [entry.id, entry.amount]))
        row.forEach((item, index) => {
          out.push({
            ...item,
            price: priceById.get(`${item.name}|${index}`) ?? item.price,
          })
        })
      }
      return out
    })()

    if (!dedupedPool.length) {
      throw new Error(
        'No enabled patterns match the selected toy(s). Turn patterns On or pick another toy.',
      )
    }

    const cheapest = Math.min(...dedupedPool.map((r) => r.price))
    const toyNote =
      fitToys.length === 1
        ? `${shortToyLabel(fitToys[0]!.name || '', fitToys[0]!.toyType, fitToys[0]!.id)} · ${toyChannelLabels(fitToys[0]!)}`
        : `${fitToys.length} toys selected`
    const taglineParts = [toyNote].filter(Boolean)

    const landEl = studio.$<HTMLInputElement>('export-orient-landscape')
    const orientation: MenuExportOrientation = studio.$<HTMLInputElement>(
      'export-orient-portrait',
    ).checked
      ? 'portrait'
      : landEl.checked
        ? 'landscape'
        : 'landscape'

    // Price cards must show the active tip unit — not always native PLS.
    const tokenRaw = studio.state().tokenAddress.trim()
    const hasTipToken = Boolean(tokenRaw && isAddress(tokenRaw))
    const tokenAddress = hasTipToken ? tokenRaw : undefined
    let tipUnit = chain.symbol
    if (hasTipToken) {
      const saved = (studio.state().savedTokens || []).find(
        (t) => t.address.toLowerCase() === tokenRaw.toLowerCase(),
      )
      tipUnit =
        (saved ? tokenDisplayLabel(saved) : '') ||
        studio.ctx.getTokenLabelFieldValue().trim() ||
        studio.ctx.tokenLabelForAddress(tokenRaw) ||
        studio.state().tokenSymbol ||
        'TOKEN'
    }

    return {
      brand: APP_NAME,
      displayName: '',
      tagline: taglineParts.join(' · '),
      chainLabel: chain.label,
      symbol: tipUnit,
      receive: studio.state().receive.trim() || undefined,
      cheapest,
      // Used only by Export JPG
      orientation,
      chainId: chain.chain.id,
      chainRpcs: chain.rpcs.slice(),
      explorerUrl: chain.chain.blockExplorers?.default.url,
      nativeSymbol: chain.symbol,
      nativeDecimals: chain.chain.nativeCurrency.decimals ?? 18,
      tokenAddress,
      tokenDecimals: studio.state().tokenDecimals,
      // Keep ticker for wallet/scripts when label differs (e.g. PornDai vs DAI)
      tokenSymbol: hasTipToken
        ? studio.state().tokenSymbol || tipUnit
        : undefined,
      links: [],
      items: dedupedPool.map((item) => ({
        ...item,
        paymentUri: studio.buildExportPaymentUri({
          ...item,
          coin: tipUnit,
        }),
      })),
    }
  }

  studio.exportMenuJpg = async function exportMenuJpg() {
    if (!studio.requireTipWalletForExport()) return
    const btn = studio.$<HTMLButtonElement>('btn-export-menu-jpg')
    const landEl = studio.$<HTMLInputElement>('export-orient-landscape')
    const portEl = studio.$<HTMLInputElement>('export-orient-portrait')
    const prev = btn.textContent
    btn.disabled = true
    landEl.disabled = true
    portEl.disabled = true
    try {
      await exportTipMenuJpg(await studio.buildMenuExportPayload())
      studio.ctx.showError('')
      btn.textContent = 'Saved'
      window.setTimeout(() => {
        if (btn.textContent === 'Saved') btn.textContent = prev
      }, 1800)
    } catch (e) {
      studio.ctx.showError(e instanceof Error ? e.message : String(e))
      btn.textContent = prev
    } finally {
      btn.disabled = false
      landEl.disabled = false
      portEl.disabled = false
    }
  }

  studio.exportMenuHtml = async function exportMenuHtml() {
    if (!studio.requireTipWalletForExport()) return
    const btn = studio.$<HTMLButtonElement>('btn-export-menu-html')
    const prev = btn.textContent
    btn.disabled = true
    try {
      // Omit orientation so landscape/portrait never touches HTML
      const { orientation: _jpgOnly, ...htmlInput } = await studio.buildMenuExportPayload()
      await exportTipMenuHtml(htmlInput)
      studio.ctx.showError('')
      btn.textContent = 'Saved'
      window.setTimeout(() => {
        if (btn.textContent === 'Saved') {
          btn.textContent = prev
        }
      }, 1800)
    } catch (e) {
      studio.ctx.showError(e instanceof Error ? e.message : String(e))
      btn.textContent = prev
    } finally {
      btn.disabled = false
    }
  }

  studio.wireTipMenuEvents = function wireTipMenuEvents() {
    studio.$('btn-pattern-create').addEventListener('click', () =>
      studio.openPatternWizard('create'),
    )
    studio.$('btn-pattern-catalog').addEventListener('click', () =>
      studio.openPatternCatalog(),
    )
    studio.$('btn-pattern-catalog-close').addEventListener('click', () =>
      studio.closePatternCatalog(),
    )
    studio.$('btn-menu-share').addEventListener('click', () => studio.openShareCardModal())
    studio.$('btn-menu-share-close').addEventListener('click', () =>
      studio.closeShareCardModal(),
    )
    onBackdropDismiss(studio.$('menu-share-modal'), studio.closeShareCardModal)
    studio.$('btn-export-need-wallet-ok').addEventListener('click', () => {
      studio.closeNeedWalletPopup()
      studio.closeShareCardModal()
      studio.ctx.goHome()
      window.setTimeout(() => {
        document.getElementById('receive')?.focus()
      }, 0)
    })
    onBackdropDismiss(studio.$('export-need-wallet-modal'), studio.closeNeedWalletPopup)
    // Tip / Hub / Surveys / X live in shared hub footer (#ihmb-footer).
    onBackdropDismiss(studio.$('pattern-catalog'), studio.closePatternCatalog)
    studio.$('pattern-catalog-search').addEventListener('input', () =>
      studio.paintCatalogBrowser(),
    )
    studio.$('pattern-catalog-toy').addEventListener('change', () =>
      studio.paintCatalogBrowser(),
    )
    studio.$('btn-wizard-cancel').addEventListener('click', () => studio.closePatternWizard())
    studio.$('btn-wizard-save').addEventListener('click', () => studio.commitPatternWizard())
    studio.$('wizard-name').addEventListener('input', () => studio.checkWizardDuplicate())
    studio.$('wizard-needs').addEventListener('change', () => {
      studio.readWizardDraft()
      studio.paintWizardStrengths()
    })
    studio.$('wizard-interval').addEventListener('change', () => {
      studio.readWizardDraft()
      studio.paintWizardPreview()
    })
    studio.$('wizard-interval').addEventListener('input', () => studio.checkWizardDuplicate())
    studio.$('btn-wizard-add-step').addEventListener('click', () => {
      studio.readWizardDraft()
      if (studio.wizardStrengths.length >= 32) return
      studio.wizardStrengths.push(4)
      studio.wizardStepMotors.push(0)
      for (const lane of studio.wizardLanes) lane.push(4)
      studio.paintWizardStrengths()
    })
    studio.$('btn-wizard-rm-step').addEventListener('click', () => {
      studio.readWizardDraft()
      if (studio.wizardStrengths.length <= 1) return
      studio.wizardStrengths.pop()
      studio.wizardStepMotors.pop()
      for (const lane of studio.wizardLanes) lane.pop()
      studio.paintWizardStrengths()
    })

    studio.$('menu-tip-currency').addEventListener('change', () => {
      const currency = studio.$<HTMLSelectElement>('menu-tip-currency')
      const picked = currency.value
      currency.value = ''
      if (!picked) return
      if (picked === '__clear__') {
        studio.clearPaintFromVisibleToys()
        return
      }
      if (picked === '__all__') {
        studio.assignAllCurrenciesToVisiblePatterns()
        return
      }
      studio.assignCurrencyToVisiblePatterns(picked === 'native' ? '' : picked)
    })

    studio.$('btn-menu-base-apply').addEventListener('click', () => {
      const usdLo = Number(studio.$<HTMLInputElement>('menu-base-price').value)
      const usdHi = Number(studio.$<HTMLInputElement>('menu-top-price').value)
      const tipCoin = studio.activeTipCoin()
      const usdPer =
        peekUsdPerTipUnit(tipCoin) ?? studio.paintedUsdPerUnit
      if (usdPer == null || !Number.isFinite(usdPer) || usdPer <= 0) {
        studio.ctx.showError(
          `${studio.noPriceDetectedNote(tipCoin.display || 'tip coin')} — then Scale menu`,
        )
        return
      }
      if (
        !Number.isFinite(usdLo) ||
        usdLo <= 0 ||
        !Number.isFinite(usdHi) ||
        usdHi <= 0
      ) {
        studio.paintPatterns()
        return
      }
      const toyId = studio.activePatternToyId || ''
      if (
        !studio.applyUsdScale({
          toyId: toyId || undefined,
          usdLo,
          usdHi,
          usdPer,
        })
      ) {
        studio.ctx.showError('Could not convert USD tips to the tip coin')
        return
      }
      studio.setCoinMatrixStatus(
        toyId
          ? `Scaled this toy · $${formatUsdApprox(usdLo)}–$${formatUsdApprox(usdHi)}`
          : `Scaled shared menu · $${formatUsdApprox(usdLo)}–$${formatUsdApprox(usdHi)}`,
      )
      studio.ctx.showError('')
      studio.paintPatterns()
      studio.ctx.paintSession()
    })
    const paintScaleUsdTitle = (el: HTMLInputElement) => {
      const coin = studio.activeTipCoin()
      const usd = Number(el.value)
      const usdPer = peekUsdPerTipUnit(coin) ?? studio.paintedUsdPerUnit
      if (!Number.isFinite(usd) || usd < 0 || usdPer == null || usdPer <= 0) {
        el.title = studio.noPriceDetectedNote(coin.display || 'tip coin')
        return
      }
      const decimals = coin.tokenAddress
        ? studio.decimalsForToken(coin.tokenAddress)
        : 18
      const tokens = usdTargetToTokenAmount(usd, usdPer, decimals)
      el.title =
        tokens == null
          ? `$${formatUsdApprox(usd)} USD`
          : `$${formatUsdApprox(usd)} ≈ ${tokens.toLocaleString()} ${coin.display}`
    }
    /**
     * Keep the typed range even when there is no quote to scale with, so a
     * repaint never snaps the fields back to a stale value.
     */
    const commitScaleUsd = () => {
      const lo = Number(studio.$<HTMLInputElement>('menu-base-price').value)
      const hi = Number(studio.$<HTMLInputElement>('menu-top-price').value)
      if (!Number.isFinite(lo) || lo <= 0 || !Number.isFinite(hi) || hi <= 0) {
        return
      }
      const toyId = studio.activePatternToyId || ''
      if (toyId) {
        studio.state().toyMenuUsd = {
          ...(studio.state().toyMenuUsd || {}),
          [toyId]: { lo, hi },
        }
        studio.ctx.saveSettings({
          ...studio.ctx.readForm(),
          toyMenuUsd: studio.state().toyMenuUsd,
        })
        return
      }
      studio.state().menuUsdLo = lo
      studio.state().menuUsdHi = hi
      studio.ctx.saveSettings({
        ...studio.ctx.readForm(),
        menuUsdLo: lo,
        menuUsdHi: hi,
      })
    }
    for (const id of ['menu-base-price', 'menu-top-price'] as const) {
      studio.$(id).addEventListener('input', () => {
        paintScaleUsdTitle(studio.$<HTMLInputElement>(id))
      })
      studio.$(id).addEventListener('change', commitScaleUsd)
      studio.$(id).addEventListener('blur', commitScaleUsd)
    }
    for (const id of ['menu-base-price', 'menu-top-price'] as const) {
      studio.$(id).addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        studio.$('btn-menu-base-apply').click()
      }
    })
    }

    const commitMaxVibe = () => {
      const cap = clampMenuMaxVibe(studio.$<HTMLInputElement>('menu-max-vibe').value, 8)
      const toyId = studio.activePatternToyId || ''
      if (toyId) {
        const next = { ...(studio.state().toyMaxVibe || {}) }
        if (cap >= 8) delete next[toyId]
        else next[toyId] = cap
        studio.state().toyMaxVibe = next
        studio.ctx.saveSettings({
          ...studio.ctx.readForm(),
          toyMaxVibe: studio.state().toyMaxVibe,
        })
        studio.ctx.applyDeviceSettings()
        return
      }
      studio.state().menuMaxVibe = cap
      studio.ctx.saveSettings({
        ...studio.ctx.readForm(),
        menuMaxVibe: cap,
      })
      studio.ctx.applyDeviceSettings()
    }
    studio.$('menu-max-vibe').addEventListener('input', () => {
      const cap = clampMenuMaxVibe(studio.$<HTMLInputElement>('menu-max-vibe').value, 8)
      studio.$<HTMLOutputElement>('menu-max-vibe-val').textContent = `${cap}/8`
    })
    studio.$('menu-max-vibe').addEventListener('change', commitMaxVibe)

    studio.$('menu-sort').addEventListener('change', () => {
      const v = studio.$<HTMLSelectElement>('menu-sort').value
      if (!isMenuSort(v)) return
      studio.state().menuSort = v
      studio.ctx.saveSettings({ ...studio.ctx.readForm(), menuSort: studio.state().menuSort })
      studio.paintPatterns()
    })

    studio.$('btn-menu-toys-import').addEventListener('click', () => {
      const roster = studio.ctx.getDeviceToys()
      const menuToys = toysForTipMenu(roster)
      // Only currently connected hardware — never catalog stand-ins.
      const ids = importLinkedFilterIds(roster, menuToys)
      if (!ids.length) {
        studio.ctx.showError('Use linked needs a connected toy on Device.')
        return
      }
      // null = follow connected toys as they change (Import used to pin stale ids).
      studio.state().menuFilterToyIds = null
      studio.ctx.saveSettings({
        ...studio.ctx.readForm(),
        menuFilterToyIds: studio.state().menuFilterToyIds,
      })
      studio.ctx.showError('')
      const labels = ids
        .map((id) => {
          const toy = roster.find((t) => t.id === id) || menuToys.find((t) => t.id === id)
          return shortToyLabel(toy?.name || '', toy?.toyType, id)
        })
        .filter(Boolean)
      studio.setCoinMatrixStatus(
        `Tip menu · ${ids.length} linked${labels.length ? ` · ${labels.join(' · ')}` : ''}`,
      )
      studio.runToyMenuWork(`Loading ${ids.length} linked toy${ids.length === 1 ? '' : 's'}…`, () => {
        if (studio.selectedCoinKeys.size) studio.distributeWhitelistAcrossToys()
        studio.paintPatterns()
      })
    })

    studio.$('btn-menu-toys-none').addEventListener('click', () => {
      studio.state().menuFilterToyIds = []
      studio.ctx.saveSettings({
        ...studio.ctx.readForm(),
        menuFilterToyIds: studio.state().menuFilterToyIds,
      })
      studio.runToyMenuWork('Clearing toys…', () => {
      studio.paintPatterns()
    })
    })

    studio.$('btn-coin-csv-export').addEventListener('click', () => {
      const csv = exportCoinRewardCsv(studio.state().coinRewardRules || [])
      studio.downloadText(`${APP_SLUG}-coin-rewards.csv`, csv)
      studio.setCoinMatrixStatus(
        `Exported ${(studio.state().coinRewardRules || []).length} row(s)`,
      )
    })

    studio.$('btn-coin-csv-starter').addEventListener('click', () => {
      const chain = CHAINS[studio.state().chainKey]
      const csv = starterCoinRewardCsv({
        tokens: (studio.state().savedTokens || []).map((t) => ({
          address: t.address,
          symbol: t.symbol,
          label: tokenDisplayLabel(t),
        })),
        patterns: PATTERNS.filter((p) => !studio.state().disabledPatterns.includes(p.id)).map(
          (p) => ({
            id: p.id,
            name: p.name,
            price: studio.state().patternPrices[p.id] ?? p.price,
          }),
        ),
        includeNative: true,
        nativeSymbol: chain.symbol,
      })
      studio.downloadText(`${APP_SLUG}-coin-rewards-starter.csv`, csv)
      studio.setCoinMatrixStatus(
        'Starter CSV downloaded — edit USD targets, then Import CSV',
      )
    })

    studio.$('coin-csv-import').addEventListener('change', () => {
      const input = studio.$<HTMLInputElement>('coin-csv-import')
      const file = input.files?.[0]
      input.value = ''
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        const parsed = parseCoinRewardCsv(String(reader.result || ''))
        if (parsed.errors.length && !parsed.rules.length) {
          studio.ctx.showError(parsed.errors.slice(0, 3).join(' · '))
          studio.setCoinMatrixStatus(parsed.errors[0] || 'Import failed')
          return
        }
        studio.persistCoinRules(parsed.rules)
        // Imported coins join the whitelist, else the orphan sweep on the
        // next load would treat these rows as stuck paint and drop them.
        const known = new Set(studio.coinsForPriceBoard().map((c) => c.key))
        for (const rule of parsed.rules) {
          const key = rule.tokenAddress.trim().toLowerCase()
          if (known.has(key)) studio.selectedCoinKeys.add(key)
        }
        studio.persistPaintWhitelist()
        studio.ctx.showError('')
        const bits = [`Imported ${parsed.rules.length} row(s)`]
        if (parsed.warnings.length) {
          bits.push(`${parsed.warnings.length} warning(s)`)
        }
        if (parsed.errors.length) {
          bits.push(`${parsed.errors.length} row error(s) skipped`)
        }
        studio.setCoinMatrixStatus(bits.join(' · '))
        studio.paintCoinPrice()
        studio.ctx.paintSession()
      }
      reader.readAsText(file)
    })

    studio.$('btn-coin-csv-clear').addEventListener('click', () => {
      if (
        !confirm(
          'Clear the coin reward CSV?\n\nOptional coin×pattern USD rows will be removed until you import again.',
        )
      ) {
        return
      }
      studio.persistCoinRules([])
      studio.setCoinMatrixStatus('Coin reward CSV cleared')
      studio.paintCoinPrice()
      studio.ctx.paintSession()
    })

    studio.$('menu-toy-pack-import').addEventListener('change', () => {
      const input = studio.$<HTMLInputElement>('menu-toy-pack-import')
      const file = input.files?.[0]
      const toyId = studio.pendingToyPackImportId
      studio.pendingToyPackImportId = null
      input.value = ''
      if (!file || !toyId) return
      studio.importToyMenuPackFile(file, toyId)
    })

    studio.$('btn-export-menu-jpg').addEventListener('click', () => {
      void studio.exportMenuJpg()
    })
    studio.$('btn-export-menu-html').addEventListener('click', () => {
      studio.exportMenuHtml()
    })
  }

  /**
   * Paint debugger: `__paintDebug()` in the console prints whitelist chips,
   * per-tab coins, rule count, orphaned toy ids, and localStorage read-back.
   */
  studio.paintDebugSnapshot = function paintDebugSnapshot() {
    const s = studio.state()
    const board = studio.coinsForPriceBoard()
    const rules = s.coinRewardRules || []
    const fitToys = (studio.ctx.menuFitToys() || []).filter((t) => Boolean(t.id))
    const byToy: Record<string, string[]> = {}
    for (const rule of rules) {
      for (const id of rule.toyIds.length ? rule.toyIds : ['(shared)']) {
        byToy[id] = [...new Set([...(byToy[id] || []), rule.coin])]
      }
    }
    let stored: {
      bytes: number
      rules: number
      paintCoinKeys: unknown
      menuFilterToyIds: unknown
    } = { bytes: 0, rules: 0, paintCoinKeys: [], menuFilterToyIds: [] }
    try {
      const raw = localStorage.getItem('pulsefans-tipbuzz-v1') || ''
      const parsed = JSON.parse(raw || '{}')
      stored = {
        bytes: raw.length,
        rules: (parsed.coinRewardRules || []).length,
        paintCoinKeys: parsed.paintCoinKeys || [],
        menuFilterToyIds: parsed.menuFilterToyIds ?? null,
      }
    } catch {
      /* ignore */
    }
    const snapshot = {
      selectedChips: [...studio.selectedCoinKeys].map(
        (k) => board.find((c) => c.key === k)?.label || k || 'PLS',
      ),
      selectedKeys: [...studio.selectedCoinKeys],
      paintCoinKeys: s.paintCoinKeys || [],
      boardCoins: board.map((c) => c.label),
      ruleCount: rules.length,
      coinsInRules: [
        ...new Set(
          rules.map((r) => `${r.coin}:${r.tokenAddress.toLowerCase()}`),
        ),
      ],
      tabs: fitToys.map((t) => ({
        id: t.id,
        label: shortToyLabel(t.name || '', t.toyType, t.id),
        coins: byToy[t.id!] || [],
      })),
      orphanRuleToyIds: Object.keys(byToy).filter(
        (id) => id !== '(shared)' && !fitToys.some((t) => t.id === id),
      ),
      sharedRules: (byToy['(shared)'] || []).length,
      activeTab: studio.activePatternToyId,
      stored,
    }
    // eslint-disable-next-line no-console
    console.table(snapshot.tabs)
    // eslint-disable-next-line no-console
    console.log('[paintDebug]', snapshot)
    return snapshot
  }
}
