import { isAddress } from 'viem'
import { CHAINS, type ChainKey } from '../chain/config'
import type { Saved } from '../state/settings'
import { vizStepsForPattern, patternBarsSvgString } from '../ui/patternViz'
import { fanSafeCreatorWalletUri } from '../utils/fanQr'
import { tryBuildTipPaymentUri } from '../utils/eip681'
import type { CapabilitySource } from '../utils/patternFit'
import {
  applyUniqueSkuAmounts,
  patternToyPrice,
  patternsForToyMenu,
} from '../utils/pricing'
import { shortToyLabel } from '../utils/toySilhouettes'
import {
  OVERLAY_MENU_OFFER_LIMIT,
  takeOverlayMenuOffersEvenly,
  type OverlayMenuOffer,
} from '../overlay'

export function formatOfferAmount(n: number): string {
  if (!Number.isFinite(n)) return '0'
  if (n >= 1000) {
    return n.toLocaleString(undefined, { maximumFractionDigits: 0 })
  }
  if (n >= 10) {
    return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
  }
  return n.toLocaleString(undefined, {
    maximumFractionDigits: 4,
    minimumFractionDigits: 0,
  })
}

export type MenuOfferDraft = {
  id: string
  sheetKey: string
  offer: OverlayMenuOffer
  symbol: string
  tokenAddress: string
  decimals: number
  receive: string
  chainId: number
}

/** Last-line defense: no two rows on the same toy+coin sheet share an amount. */
export function finalizeUniqueMenuOffers(
  drafts: MenuOfferDraft[],
): OverlayMenuOffer[] {
  const bySheet = new Map<string, MenuOfferDraft[]>()
  for (const draft of drafts) {
    const row = bySheet.get(draft.sheetKey) || []
    row.push(draft)
    bySheet.set(draft.sheetKey, row)
  }
  const out: OverlayMenuOffer[] = []
  for (const row of bySheet.values()) {
    const unique = applyUniqueSkuAmounts(
      row.map((draft) => ({ id: draft.id, amount: draft.offer.amount })),
    )
    const amountById = new Map(unique.map((entry) => [entry.id, entry.amount]))
    for (const draft of row) {
      const amount = amountById.get(draft.id) ?? draft.offer.amount
      const rawUri =
        draft.receive && isAddress(draft.receive)
          ? tryBuildTipPaymentUri({
              receiveAddress: draft.receive,
              amountHuman: amount,
              chainId: draft.chainId,
              decimals: draft.decimals,
              tokenAddress: draft.tokenAddress || null,
            })
          : null
      const paymentUri =
        rawUri && draft.receive
          ? fanSafeCreatorWalletUri(rawUri, draft.receive)
          : undefined
      out.push({
        ...draft.offer,
        amount,
        amountLabel: `${formatOfferAmount(amount)} ${draft.symbol}`,
        paymentUri,
      })
    }
  }
  return out
}

export type BuildStreamMenuOffersInput = {
  fitToys: CapabilitySource[]
  chainKey: ChainKey
  receive: string
  tokenAddress: string
  tokenDecimals: number
  disabledPatterns: Saved['disabledPatterns']
  featuredPatterns: Saved['featuredPatterns']
  patternPrices: Saved['patternPrices']
  toyPatternPrices: Saved['toyPatternPrices']
  tipUnitSymbol: string
  includeMenuViz?: boolean
}

/**
 * Snapshot of tip-menu patterns for OBS (carousel + tip-menu overlay).
 * Amounts always match Tip Menu Studio cards (`patternToyPrice`) — never the
 * coin-reward CSV USD→token conversion (that is for inbound tip matching only).
 */
export function buildStreamMenuOffers(
  input: BuildStreamMenuOffersInput,
): OverlayMenuOffer[] {
  const includeMenuViz = input.includeMenuViz !== false
  const fitToys = input.fitToys
  if (!fitToys.length) return []
  const chain = CHAINS[input.chainKey]
  const receive = input.receive.trim()
  const tokenRaw = input.tokenAddress.trim()
  const tokenOk = Boolean(tokenRaw && isAddress(tokenRaw))
  const decimals = tokenOk
    ? Math.max(0, Math.round(Number(input.tokenDecimals) || 18))
    : Math.max(0, Math.round(chain.chain.nativeCurrency.decimals ?? 18))
  const drafts: MenuOfferDraft[] = []
  for (const toy of fitToys) {
    const toyLabel = shortToyLabel(toy.name || '', toy.toyType, toy.id)
    const menu = patternsForToyMenu(toy, {
      disabled: input.disabledPatterns,
      featured: input.featuredPatterns,
      includeDisabled: false,
    })
    for (const p of menu) {
      const strengths = includeMenuViz ? vizStepsForPattern(p) : undefined
      const price = patternToyPrice(
        p.id,
        input.patternPrices,
        input.toyPatternPrices,
        toy.id,
      )
      if (!Number.isFinite(price) || price <= 0) continue
      const symbol = input.tipUnitSymbol
      const tokenKey = tokenOk ? tokenRaw.toLowerCase() : 'native'
      const sheetKey = `${toyLabel}|${tokenKey}`
      const offer: OverlayMenuOffer = {
        name: p.name,
        amount: price,
        amountLabel: `${formatOfferAmount(price)} ${symbol}`,
        note: toyLabel,
        blurb: String(p.blurb || '').trim() || undefined,
        featured: input.featuredPatterns.includes(p.id),
        strengths,
        barsSvg: strengths
          ? patternBarsSvgString(strengths, { w: 720, h: 64, quality: 'hd' })
          : undefined,
      }
      drafts.push({
        id: `${sheetKey}|${p.id}`,
        sheetKey,
        offer,
        symbol,
        tokenAddress: tokenOk ? tokenRaw : '',
        decimals,
        receive,
        chainId: chain.chain.id,
      })
    }
  }
  const pool = finalizeUniqueMenuOffers(drafts)
  pool.sort(
    (a, b) =>
      Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
      a.amount - b.amount ||
      (a.note || '').localeCompare(b.note || '') ||
      a.name.localeCompare(b.name),
  )
  return takeOverlayMenuOffersEvenly(
    pool,
    (row) => row.note || '',
    OVERLAY_MENU_OFFER_LIMIT,
  )
}