/**
 * Standalone tip-menu HTML for fans.
 *
 * Click a pattern → `ethereum:` URI (same payload as the card QR).
 * EIP-681 injects token name, amount, and network so a PulseChain wallet can prefill Send.
 * Mobile: scan the QR. Host over http(s) so `ethereum:` clicks open a wallet.
 */

import { sanitizeCreatorWalletQrPayload } from '../fanQr'
import { tryBuildTipPaymentUri } from '../eip681'
import type { TipMenuExportRow, TipMenuLink } from '../tipMenuTypes'

function fanTipUri(
  input: Parameters<typeof tryBuildTipPaymentUri>[0],
  receive: string,
): string | null {
  const uri = tryBuildTipPaymentUri(input)
  if (!uri) return null
  return sanitizeCreatorWalletQrPayload(uri, receive)
}

const VIZ_MAX = 8

export function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function formatPrice(n: number): string {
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

export function tipUnitLine(symbol: string, tokenSymbol?: string): string {
  const t = (tokenSymbol || '').trim()
  const s = (symbol || '').trim() || 'TOKEN'
  if (!t) return s
  if (t.toUpperCase() === s.toUpperCase()) return s
  return s
}

export function linkHref(link: TipMenuLink): string {
  const raw = link.value.trim()
  if (!raw) return '#'
  if (/^https?:\/\//i.test(raw)) return raw
  const label = link.label.toLowerCase()
  if (label === 'x') {
    const h = raw.replace(/^@+/, '')
    return `https://x.com/${encodeURIComponent(h)}`
  }
  if (label === 'telegram') {
    if (/^t\.me\//i.test(raw)) return `https://${raw}`
    const h = raw.replace(/^@+/, '')
    return `https://t.me/${encodeURIComponent(h)}`
  }
  if (label === 'discord') {
    if (/discord\.gg|discord\.com/i.test(raw)) {
      return raw.startsWith('http') ? raw : `https://${raw}`
    }
    return '#'
  }
  if (label === 'web' || label === 'link') {
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(raw) && !/\s/.test(raw)) {
      return `https://${raw}`
    }
  }
  return '#'
}

function patternBarsSvg(steps: number[]): string {
  const raw = (steps?.length ? steps : [2, 4, 3]).slice(0, 24)
  const n = Math.max(1, raw.length)
  const w = 200
  const h = 40
  const padX = 4
  const padY = 4
  const gap = Math.max(1, Math.min(3, ((w - padX * 2) / n) * 0.16))
  const usableW = w - padX * 2 - gap * (n - 1)
  const barW = Math.max(2, usableW / n)

  let path = ''
  const bars: string[] = []
  for (let i = 0; i < n; i++) {
    const v = Math.max(0, Math.min(VIZ_MAX, Number(raw[i]) || 0))
    const cx = padX + i * (barW + gap) + barW / 2
    const barH = (h - padY * 2) * (v / VIZ_MAX)
    const y = h - padY - barH
    path += `${i === 0 ? 'M' : 'L'}${cx.toFixed(1)} ${y.toFixed(1)} `
    if (v > 0) {
      const bh = Math.max(1.5, barH)
      const by = h - padY - bh
      const bx = padX + i * (barW + gap)
      bars.push(
        `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="1.2" class="bar"/>`,
      )
    }
  }

  return `<svg class="viz-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
  <line class="ceiling" x1="${padX}" y1="${padY}" x2="${w - padX}" y2="${padY}" stroke-dasharray="3 3"/>
  <line class="mid" x1="${padX}" y1="${padY + (h - padY * 2) * 0.25}" x2="${w - padX}" y2="${padY + (h - padY * 2) * 0.25}"/>
  <line class="mid" x1="${padX}" y1="${padY + (h - padY * 2) * 0.5}" x2="${w - padX}" y2="${padY + (h - padY * 2) * 0.5}"/>
  <line class="floor" x1="${padX}" y1="${h - padY}" x2="${w - padX}" y2="${h - padY}"/>
  <path class="env" d="${path.trim()}" fill="none"/>
  ${bars.join('')}
</svg>`
}

export function patternVizHtml(row: TipMenuExportRow): string {
  const lanes = row.motorStrengths?.filter((lane) => lane.length) || []
  if (lanes.length < 2) {
    return `<div class="viz" title="Intensity over time · max ceiling = 8">
    ${patternBarsSvg(row.strengths)}
    <span class="max-label">max</span>
  </div>`
  }
  return `<div class="viz viz-multi" title="Independent motor intensity over time · max ceiling = 8">
    ${lanes
      .slice(0, 3)
      .map(
        (lane, i) => `<div class="viz-lane">
      <span class="motor-label">M${i + 1}</span>
      ${patternBarsSvg(lane)}
    </div>`,
      )
      .join('')}
    <span class="max-label">max</span>
  </div>`
}

/** Build EIP-681 URI for one export row (HTML / JPG QR). */
export function resolveExportPaymentUri(
  row: Pick<TipMenuExportRow, 'price'> & Partial<TipMenuExportRow>,
  ctx: {
    receive: string
    chainId: number
    tokenAddress?: string
    tokenDecimals?: number
    nativeDecimals?: number
    tokenSymbol?: string
    networkName?: string
  },
): string | null {
  return rowPaymentUri(
    {
      name: '',
      blurb: '',
      price: row.price,
      timeSec: 0,
      tag: '',
      family: '',
      strengths: [],
      coin: row.coin,
      tokenAddress: row.tokenAddress,
      tokenDecimals: row.tokenDecimals,
      paymentUri: row.paymentUri,
    },
    ctx.receive,
    ctx.chainId,
    ctx.tokenAddress || '',
    ctx.tokenDecimals ?? 18,
    ctx.nativeDecimals ?? 18,
    ctx.tokenSymbol || '',
    ctx.networkName || '',
  )
}

export function rowPaymentUri(
  row: TipMenuExportRow,
  receive: string,
  chainId: number,
  fallbackToken: string,
  fallbackDecimals: number,
  nativeDecimals: number,
  fallbackSymbol = '',
  networkName = '',
): string | null {
  if (!receive || !/^0x[a-fA-F0-9]{40}$/i.test(receive)) return null
  const rowToken = (row.tokenAddress || fallbackToken || '').trim()
  const rowDecimals = rowToken
    ? Math.max(0, Math.round(Number(row.tokenDecimals ?? fallbackDecimals) || 18))
    : Math.max(0, Math.round(Number(nativeDecimals) || 18))
  const tokenSymbol = (row.coin || fallbackSymbol || '').trim()
  const rebuilt = fanTipUri(
    {
      receiveAddress: receive,
      amountHuman: row.price,
      chainId,
      decimals: rowDecimals,
      tokenAddress: rowToken || null,
      tokenSymbol: tokenSymbol || null,
      networkName: networkName || null,
    },
    receive,
  )
  if (rebuilt) return rebuilt
  const pre = String(row.paymentUri || '').trim()
  if (pre && pre.startsWith('ethereum:')) {
    return sanitizeCreatorWalletQrPayload(pre, receive)
  }
  return null
}
