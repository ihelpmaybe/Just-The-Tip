/**
 * Stream tip alert — operator page + live control panel (modular component).
 */
import type { OverlayStyle } from '../style'
import type { OverlayMenuStyle } from '../menuStyle'
import type { OverlayQr } from '../qrState'
import type { OverlayTipPayload } from '../publish'

export type StreamTipAlertApi = {
  paint: () => void
  readStyle: () => OverlayStyle
  saveStyle: () => void
  /** Push QR from receive wallet + form */
  syncQr: () => Promise<void>
  readQr: () => OverlayQr
  readMenuStyle: () => OverlayMenuStyle
  saveMenuStyle: () => void
  syncHub: () => void
  notify: (tip: OverlayTipPayload) => Promise<boolean>
  dispose: () => void
}

export type StreamTipAlertHost = {
  el: <T extends HTMLElement = HTMLElement>(id: string) => T
  getStyle: () => OverlayStyle
  setStyle: (s: OverlayStyle) => void
  persist: (s: OverlayStyle) => void
  getQr: () => OverlayQr
  setQr: (q: OverlayQr) => void
  persistQr: (q: OverlayQr) => void
  getReceiveAddress: () => string
  getDryRun: () => boolean
  getChainSymbol: () => string
  /** Live tip menu rows for the carousel (patterns currently offered). */
  getMenuOffers: () => import('../qrState').OverlayMenuOffer[]
  getMenuStyle: () => OverlayMenuStyle
  setMenuStyle: (s: OverlayMenuStyle) => void
  persistMenu: (s: OverlayMenuStyle) => void
  isPageActive: () => boolean
}
