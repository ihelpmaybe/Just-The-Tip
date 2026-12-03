import type { TipMenuExportInput, TipMenuExportRow } from '../tipMenuTypes'
import { paymentQrSvg } from '../exportQr'
import { CARD_MENU_CSS, cardHtml } from './cardHtml'
import { esc, formatPrice, linkHref, rowPaymentUri, tipUnitLine } from './helpers'
import { tipScript } from './tipScript'

export function buildTipMenuHtml(input: TipMenuExportInput): string {
  const items = input.items.filter((r) => r.name.trim())
  if (!items.length) {
    throw new Error(
      'No enabled patterns to export — turn some On in the tip menu.',
    )
  }

  const brand = input.brand || 'Just The Tip'
  const symbol = input.symbol || 'TOKEN'
  const displayName = input.displayName.trim()
  const tagline = (input.tagline || '').trim()
  const showTimes = (input.showTimes || '').trim()
  const unit = tipUnitLine(symbol, input.tokenSymbol)
  const receive = input.receive?.trim() || ''
  // Orientation is JPG-only; HTML stays responsive (ignores landscape/portrait).
  const links = (input.links || []).filter((l) => l.value.trim())
  const cheapestAmount =
    input.cheapest != null && Number.isFinite(input.cheapest)
      ? input.cheapest
      : Math.min(...items.map((i) => i.price))
  const floor = formatPrice(cheapestAmount)

  const canTip = Boolean(receive && /^0x[a-fA-F0-9]{40}$/i.test(receive))

  const title = displayName
    ? `${displayName} · Tip menu`
    : `${brand} Tip menu`

  const linkHtml = links.length
    ? `<nav class="links">${links
        .map((l) => {
          const href = linkHref(l)
          const external = href.startsWith('http')
          const attrs = external
            ? ' target="_blank" rel="noopener noreferrer"'
            : ''
          return `<a href="${esc(href)}"${attrs}><span class="lbl">${esc(l.label)}</span>${esc(l.value)}</a>`
        })
        .join('')}</nav>`
    : ''

  const tipCfg = {
    receive,
    symbol,
    tokenSymbol: input.tokenSymbol || '',
    /** Present when fans must send ERC‑20 (label-only; no wallet APIs). */
    tokenAddress: (input.tokenAddress || '').trim(),
    chainId: Number(input.chainId) || 369,
  }
  const cfgJson = JSON.stringify(tipCfg).replace(/</g, '\\u003c')

  const chainId = Number(input.chainId) || 369
  const tokenAddress = (input.tokenAddress || '').trim()
  const decimals = tokenAddress
    ? Math.max(0, Math.round(Number(input.tokenDecimals) || 18))
    : Math.max(0, Math.round(Number(input.nativeDecimals) || 18))
  const nativeDecimals = Math.max(
    0,
    Math.round(Number(input.nativeDecimals) || 18),
  )

  const cheapestUri = canTip
    ? rowPaymentUri(
        {
          name: '',
          blurb: '',
          price: cheapestAmount,
          timeSec: 0,
          tag: '',
          family: '',
          strengths: [],
          tokenAddress: tokenAddress || undefined,
          tokenDecimals: decimals,
        },
        receive,
        chainId,
        tokenAddress,
        decimals,
        nativeDecimals,
        symbol,
        input.chainLabel,
      )
    : null

  const cheapestCap = [floor, symbol, input.chainLabel]
    .filter(Boolean)
    .join(' · ')
  const mainQrSvg =
    canTip && cheapestUri
      ? `${paymentQrSvg(cheapestUri, 156)}<span class="qr-cap">${esc(cheapestCap)}</span>`
      : ''

  const cardFor = (r: TipMenuExportRow) => {
    const rowSymbol = (r.coin || symbol || 'TOKEN').trim() || 'TOKEN'
    const uri = canTip
      ? rowPaymentUri(
          r,
          receive,
          chainId,
          tokenAddress,
          decimals,
          nativeDecimals,
          symbol,
          input.chainLabel,
        )
      : null
    return cardHtml(r, rowSymbol, canTip, uri, input.chainLabel)
  }
  const toyNames = [
    ...new Set(items.map((r) => (r.forToy || '').trim()).filter(Boolean)),
  ]
  const patternGrid =
    toyNames.length > 1
      ? toyNames
          .map((toy) => {
            const rows = items.filter((r) => (r.forToy || '').trim() === toy)
            if (!rows.length) return ''
            return `<section class="toy-block" aria-label="${esc(toy)}">
    <h2 class="toy-h">${esc(toy)}</h2>
    <div class="grid">${rows.map(cardFor).join('\n    ')}</div>
  </section>`
          })
          .join('\n  ')
      : `<section class="grid" aria-label="Patterns">
    ${items.map(cardFor).join('\n    ')}
  </section>`
  const toyBit = toyNames.length > 1 ? `${toyNames.length} toys · ` : ''

  const payPanel = canTip
    ? `<div class="pay-layout">
    <div class="pay-qr-wrap" aria-label="Payment QR">${mainQrSvg}</div>
    <div>
      <p class="rule"><strong>Same EIP-681 as the QR:</strong> click a pattern (or Open payment) to send with token name, amount, and network filled in. Scan the QR from a PulseChain wallet. Host this page over http(s) so <code>ethereum:</code> links can open a wallet — a downloaded file often cannot.</p>
      <p id="file-warn" class="file-warn" hidden>This is a downloaded file. Scan the QR, or open this menu from an http(s) URL so Pay can launch a wallet.</p>
      <p class="wallet">${esc(receive)}</p>
      <a id="btn-pay-now" class="pay-now" href="${esc(cheapestUri || '#')}"${cheapestUri ? ` data-payment-uri="${esc(cheapestUri)}" data-amount="${esc(floor)}" data-name="tip"` : ' aria-disabled="true"'}>Open payment</a>
      <div class="pay-actions">
        <button type="button" id="btn-copy-addr">Copy address</button>
        <button type="button" id="btn-copy-payment"${cheapestUri ? ` data-default-uri="${esc(cheapestUri)}"` : ''}>Copy payment link</button>
      </div>
      <div id="selected-tip">Tap a pattern — wallet Send should prefill token, amount, and network</div>
      <p id="pay-uri-display">${cheapestUri ? `EIP-681: <code>${esc(cheapestUri)}</code>` : ''}</p>
    </div>
  </div>`
    : `<p class="rule">Set a valid 0x receive address in Just The Tip before export — QRs need that wallet, plus token name, amount, and network.</p>`

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="color-scheme" content="dark"/>
<title>${esc(title)}</title>
<style>
${CARD_MENU_CSS}
</style>
</head>
<body>
<main class="wrap">
  <p class="brand">${esc(brand.toUpperCase())}</p>
  ${displayName ? `<h1>${esc(displayName)}</h1>` : ''}
  ${tagline ? `<p class="tagline">${esc(tagline)}</p>` : ''}
  ${
    showTimes
      ? `<p class="show-times"><span class="lbl">Show times</span>${esc(showTimes)}</p>`
      : ''
  }
  <p class="subtitle">Tip menu</p>
  ${linkHtml}
  <section class="panel" aria-label="How to tip">
    <p><strong>Send ${esc(unit)} on ${esc(input.chainLabel)}</strong></p>
    <p class="rule">Tip at least ${esc(floor)} ${esc(symbol)} · higher amounts unlock the next pattern up</p>
    ${payPanel}
  </section>
  ${patternGrid}
  <footer class="foot">
    <span>${esc(toyBit)}${items.length} pattern${items.length === 1 ? '' : 's'} · cheapest ${esc(floor)} ${esc(symbol)}</span>
    <span>${esc(brand)} · PulseChain · EIP-681</span>
  </footer>
</main>
<div id="tip-toast" role="status" aria-live="polite"></div>
${canTip ? `<script>\n${tipScript(cfgJson)}\n</script>` : ''}
</body>
</html>
`
}

