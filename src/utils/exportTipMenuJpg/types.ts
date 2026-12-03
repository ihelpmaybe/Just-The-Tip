export type TipMenuExportRow = {
  name: string
  blurb: string
  price: number
  timeSec: number
  tag: string
  family: string
  strengths: number[]
  /** Independent 0–8 strength rows for M1, M2, etc. */
  motorStrengths?: number[][]
  /** Brighter tile on export */
  featured?: boolean
  /** When multi-toy menus differ by performer / device */
  forToy?: string
  /** Per-row tip coin (coin reward matrix) */
  coin?: string
  tokenAddress?: string
  tokenDecimals?: number
  usdTarget?: number
  /** Pre-built EIP-681 payment URI for this row (export QR). */
  paymentUri?: string
}

export type MenuExportOrientation = 'landscape' | 'portrait'

export type TipMenuLink = {
  label: string
  value: string
}

export type TipMenuExportInput = {
  brand?: string
  displayName: string
  tagline?: string
  /** When the creator goes live / takes tips */
  showTimes?: string
  chainLabel: string
  /** Unit shown on price cards (active tip token label, or native). */
  symbol: string
  /**
   * Optional second unit. Prefer omitting when `symbol` is already the tip unit.
   * Kept for older dual-label menus (“PLS or TOKEN”).
   */
  tokenSymbol?: string
  receive?: string
  cheapest?: number
  links?: TipMenuLink[]
  items: TipMenuExportRow[]
  /** JPG canvas aspect only — HTML export ignores this */
  orientation?: MenuExportOrientation
  /** EVM chain id (kept for export metadata / future payment URIs) */
  chainId?: number
  chainRpcs?: string[]
  explorerUrl?: string
  /** Native gas/chain currency (wallet_addEthereumChain) — not the tip unit. */
  nativeSymbol?: string
  nativeDecimals?: number
  /** When set, tips send this ERC‑20 instead of native */
  tokenAddress?: string
  tokenDecimals?: number
}

