import { isAddress } from 'viem'
import { CHAINS } from '../chain/config'
import { tokenDisplayLabel } from '../state/tokens'
import type { Saved } from '../state/settings'
import type { DeviceToy } from '../device/controller'
import type { PageView } from '../ui/navigation'
import {
  mountStreamTipAlert,
  normalizeOverlayStyle,
  defaultOverlayStyle,
  normalizeOverlayQr,
  defaultOverlayQr,
  normalizeOverlayMenuStyle,
  defaultOverlayMenuStyle,
  pushOverlayQr,
  pushOverlayLadder,
} from '../overlay'
import { toysForTipMenu, resolvedFilterToyIds as resolveTipMenuFilterIds } from '../utils/tipFilterToys'
import { buildStreamMenuOffers } from './streamMenuOffers'

export type OverlayBridgeDeps = {
  $: <T extends HTMLElement>(id: string) => T
  getState: () => Saved
  setState: (next: Saved) => void
  persistSettings: (s: Saved) => boolean
  getView: () => PageView
  rosterToys: () => DeviceToy[]
  tokenLabelForAddress: (addr: string) => string
  getTokenLabelFieldValue: () => string
}

export function createOverlayBridge(deps: OverlayBridgeDeps) {
  let menuOfferPushTimer = 0
  let overlayPushHeavy = false

  function tipMenuUnitSymbol(): string {
    const state = deps.getState()
    const chain = CHAINS[state.chainKey]
    const tokenRaw = state.tokenAddress.trim()
    if (tokenRaw && isAddress(tokenRaw)) {
      const saved = (state.savedTokens || []).find(
        (t) => t.address.toLowerCase() === tokenRaw.toLowerCase(),
      )
      return (
        (saved ? tokenDisplayLabel(saved) : '') ||
        deps.getTokenLabelFieldValue().trim() ||
        deps.tokenLabelForAddress(tokenRaw) ||
        state.tokenSymbol ||
        'TOKEN'
      )
    }
    return chain.symbol
  }

  function resolvedFilterToyIds(menuToys: DeviceToy[]): string[] {
    const state = deps.getState()
    return resolveTipMenuFilterIds(menuToys, state.menuFilterToyIds)
  }

  function menuFitToys(): import('../utils/patternFit').CapabilitySource[] | null {
    const menuToys = toysForTipMenu(deps.rosterToys())
    const ids = new Set(resolvedFilterToyIds(menuToys))
    return menuToys.filter((t) => t.id && ids.has(t.id))
  }

  function streamMenuOffers(opts?: { includeMenuViz?: boolean }) {
    const state = deps.getState()
    return buildStreamMenuOffers({
      fitToys: menuFitToys() || [],
      chainKey: state.chainKey,
      receive: state.receive,
      tokenAddress: state.tokenAddress,
      tokenDecimals: state.tokenDecimals,
      disabledPatterns: state.disabledPatterns,
      featuredPatterns: state.featuredPatterns,
      patternPrices: state.patternPrices,
      toyPatternPrices: state.toyPatternPrices,
      tipUnitSymbol: tipMenuUnitSymbol(),
      includeMenuViz: opts?.includeMenuViz,
    })
  }

  function scheduleStreamMenuPush() {
    window.clearTimeout(menuOfferPushTimer)
    const delay = overlayPushHeavy ? 450 : 2_400
    const state = deps.getState()
    menuOfferPushTimer = window.setTimeout(() => {
      const baseQr = normalizeOverlayQr({
        ...(state.overlayQr || defaultOverlayQr),
        address: state.receive || '',
      })
      const needMenuOffers =
        baseQr.slides.menu !== false || baseQr.slides.qr !== false
      const q = normalizeOverlayQr({
        ...baseQr,
        menuOffers: needMenuOffers ? streamMenuOffers() : [],
        menuSymbol: tipMenuUnitSymbol(),
      })
      overlayPushHeavy = true
      deps.setState({
        ...deps.getState(),
        overlayQr: normalizeOverlayQr({ ...q, menuOffers: [] }),
      })
      void pushOverlayQr(q)
      void pushOverlayLadder(streamMenuOffers({ includeMenuViz: false }))
    }, delay)
  }

  const tipAlert = mountStreamTipAlert({
    el: deps.$,
    getStyle: () =>
      normalizeOverlayStyle(deps.getState().overlayStyle || defaultOverlayStyle),
    setStyle: (s) => {
      deps.setState({ ...deps.getState(), overlayStyle: s })
    },
    persist: (s) => {
      const state = deps.getState()
      deps.setState({ ...state, overlayStyle: s })
      deps.persistSettings({ ...state, overlayStyle: s })
    },
    getQr: () =>
      normalizeOverlayQr({
        ...(deps.getState().overlayQr || defaultOverlayQr),
        address: deps.getState().receive,
      }),
    setQr: (q) => {
      deps.setState({
        ...deps.getState(),
        overlayQr: normalizeOverlayQr({ ...q, menuOffers: [] }),
      })
    },
    persistQr: (q) => {
      const state = deps.getState()
      const nextQr = normalizeOverlayQr({ ...q, menuOffers: [] })
      deps.setState({ ...state, overlayQr: nextQr })
      deps.persistSettings({ ...state, overlayQr: nextQr })
    },
    getMenuStyle: () =>
      normalizeOverlayMenuStyle(
        deps.getState().overlayMenu || defaultOverlayMenuStyle,
      ),
    setMenuStyle: (s) => {
      deps.setState({ ...deps.getState(), overlayMenu: s })
    },
    persistMenu: (s) => {
      const state = deps.getState()
      deps.setState({ ...state, overlayMenu: s })
      deps.persistSettings({ ...state, overlayMenu: s })
    },
    getReceiveAddress: () => deps.getState().receive || '',
    getDryRun: () => false,
    getChainSymbol: () => tipMenuUnitSymbol(),
    getMenuOffers: () => streamMenuOffers(),
    isPageActive: () => deps.getView() === 'obs',
  })

  return {
    tipAlert,
    tipMenuUnitSymbol,
    resolvedFilterToyIds,
    menuFitToys,
    streamMenuOffers,
    scheduleStreamMenuPush,
  }
}