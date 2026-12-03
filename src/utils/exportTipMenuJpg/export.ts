import { paymentQrDataUrl } from '@pulsefans/domain/utils/exportQr'
import { resolveExportPaymentUri } from '@pulsefans/domain/utils/exportTipMenuHtml'
import { APP_SLUG } from '../../version'
import type {
  MenuExportOrientation,
  TipMenuExportInput,
  TipMenuExportRow,
  TipMenuLink,
} from './types'
import {
  C,
  FONT_DISPLAY,
  FONT_SANS,
  GRID_GAP,
  PAD_TOP,
  PRESETS,
  SCALE,
} from './theme'
import {
  cleanLink,
  drawTile,
  formatPrice,
  loadQrImage,
  measureHeaderH,
  paintBackground,
  pickGrid,
  prettyTelegram,
  prettyX,
  roundRect,
  tipUnitLine,
  truncate,
  wrapLines,
} from './canvas'

export type { MenuExportOrientation, TipMenuExportInput, TipMenuExportRow, TipMenuLink } from './types'

export function formatShareLinks(opts: {
  x?: string
  telegram?: string
  discord?: string
  web?: string
  extra?: string
}): TipMenuLink[] {
  const out: TipMenuLink[] = []
  const x = prettyX(opts.x)
  if (x) out.push({ label: 'X', value: x })
  const tg = prettyTelegram(opts.telegram)
  if (tg) out.push({ label: 'Telegram', value: tg })
  const dc = cleanLink(opts.discord)
  if (dc) out.push({ label: 'Discord', value: dc })
  const web = cleanLink(opts.web)
  if (web) out.push({ label: 'Web', value: web })
  const extra = cleanLink(opts.extra)
  if (extra) out.push({ label: 'Link', value: extra })
  return out
}

type Tile = {
  row: TipMenuExportRow
  blurbLines: string[]
  qrImg: HTMLImageElement | null
}

/**
 * Draw tip menu → JPEG download.
 */
export async function exportTipMenuJpg(
  input: TipMenuExportInput,
): Promise<void> {
  const items = input.items.filter((r) => r.name.trim())
  if (!items.length) {
    throw new Error(
      'No enabled patterns to export — turn some On in the tip menu.',
    )
  }

  const orientation: MenuExportOrientation =
    input.orientation === 'portrait' ? 'portrait' : 'landscape'
  const preset = PRESETS[orientation]
  const W = preset.w
  const padX = preset.padX
  const brand = input.brand || 'Just The Tip'
  const symbol = input.symbol || 'TOKEN'
  const displayName = input.displayName.trim() || 'Tip menu'
  const tagline = (input.tagline || '').trim()
  const showTimes = (input.showTimes || '').trim()
  const unit = tipUnitLine(symbol, input.tokenSymbol)
  const receive = input.receive?.trim() || ''
  const hasName = Boolean(input.displayName.trim())
  const links = (input.links || []).filter((l) => l.value.trim())
  const payCtx = {
    receive,
    chainId: input.chainId ?? 369,
    tokenAddress: input.tokenAddress,
    tokenDecimals: input.tokenDecimals,
    nativeDecimals: input.nativeDecimals ?? 18,
    tokenSymbol: symbol,
    networkName: input.chainLabel,
  }
  const rowUris = items.map((row) => resolveExportPaymentUri(row, payCtx))
  const hasPayQr = Boolean(receive && rowUris.some(Boolean))
  const tileQrImgs = await Promise.all(
    rowUris.map(async (uri) =>
      uri ? loadQrImage(await paymentQrDataUrl(uri, 320)) : null,
    ),
  )
  let cheapestUri: string | null = null
  let cheapestPrice = Infinity
  for (let i = 0; i < items.length; i++) {
    const uri = rowUris[i]
    if (!uri) continue
    const price = items[i]!.price
    if (price < cheapestPrice) {
      cheapestPrice = price
      cheapestUri = uri
    }
  }
  const panelQrImg = cheapestUri
    ? await loadQrImage(await paymentQrDataUrl(cheapestUri, 140))
    : null

  const scratch = document.createElement('canvas').getContext('2d')
  if (!scratch) throw new Error('Canvas unavailable')

  const innerW = W - padX * 2
  const footerH = 64
  const { headerH, panelH } = measureHeaderH(scratch, {
    hasName,
    tagline: Boolean(tagline),
    showTimes: Boolean(showTimes),
    links,
    receive: Boolean(receive),
    hasPayQr,
    innerW,
    padX,
    W,
  })

  // Height budget for tiles inside the target aspect frame
  const budgetH = Math.max(
    preset.minCardH,
    preset.targetH - headerH - footerH,
  )
  const grid = pickGrid(items.length, innerW, budgetH, preset)

  // Final canvas: keep width fixed (L/P); grow height if grid needs more room
  const neededH = Math.ceil(headerH + grid.gridH + footerH)
  const H = Math.max(preset.targetH, neededH)

  // Re-scale card heights to fill extra room when we have tall budget and short grid
  let cardH = grid.cardH
  const cardW = grid.cardW
  if (neededH < preset.targetH && grid.rows > 0) {
    // Expand cards evenly into leftover space under footer reserve
    const room = preset.targetH - headerH - footerH
    const stretch =
      (room - GRID_GAP * Math.max(0, grid.rows - 1)) / grid.rows
    if (stretch > cardH) {
      cardH = Math.min(stretch, (cardW / preset.cardAspect) * 1.2)
    }
  }

  const blurbMaxLines = cardH >= 175 ? 2 : 1
  const blurbFont = cardW < 220 ? 10 : 11
  scratch.font = `400 ${blurbFont}px ${FONT_SANS}`
  const textW = cardW - 24
  const tiles: Tile[] = items.map((row, i) => ({
    row,
    blurbLines: wrapLines(scratch, row.blurb || '', textW, blurbMaxLines),
    qrImg: tileQrImgs[i] ?? null,
  }))

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(W * SCALE)
  canvas.height = Math.round(H * SCALE)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.scale(SCALE, SCALE)
  paintBackground(ctx, W, H)

  let y = PAD_TOP

  // Brand
  ctx.fillStyle = C.ember
  ctx.font = `600 13px ${FONT_SANS}`
  ctx.fillText(brand.toUpperCase(), padX, y + 12)
  y += 28

  if (hasName) {
    ctx.fillStyle = C.ink
    const nameSize = orientation === 'portrait' ? 42 : 48
    ctx.font = `600 ${nameSize}px ${FONT_DISPLAY}`
    ctx.fillText(truncate(ctx, displayName, innerW), padX, y + 38)
    y += orientation === 'portrait' ? 52 : 58
  }

  if (tagline) {
    ctx.fillStyle = C.soft
    ctx.font = `400 17px ${FONT_SANS}`
    ctx.fillText(truncate(ctx, tagline, innerW), padX, y + 15)
    y += 28
  }

  if (showTimes) {
    ctx.fillStyle = C.ember
    ctx.font = `600 12px ${FONT_SANS}`
    ctx.fillText('SHOW TIMES', padX, y + 12)
    y += 16
    ctx.fillStyle = C.soft
    ctx.font = `500 16px ${FONT_SANS}`
    ctx.fillText(truncate(ctx, showTimes, innerW), padX, y + 14)
    y += 28
  }

  const headHasMeta = hasName || Boolean(tagline) || Boolean(showTimes)
  ctx.fillStyle = headHasMeta ? C.soft : C.ink
  ctx.font = headHasMeta
    ? `500 20px ${FONT_SANS}`
    : `600 40px ${FONT_DISPLAY}`
  ctx.fillText('Tip menu', padX, y + (headHasMeta ? 16 : 32))
  y += headHasMeta ? 34 : 50

  // Social / links strip
  if (links.length) {
    y += 4
    let px = padX
    let py = y
    const maxX = W - padX
    const pillH = 28
    const gap = 10
    let rowBottom = py + pillH

    ctx.font = `600 13px ${FONT_SANS}`
    for (const link of links) {
      const label = link.label.trim() || 'Link'
      const value = link.value.trim()
      const text = `${label}  ${value}`
      const tw = ctx.measureText(text).width
      const pillW = Math.min(innerW, tw + 28)

      if (px + pillW > maxX && px > padX) {
        px = padX
        py = rowBottom + 8
        rowBottom = py + pillH
      }

      ctx.fillStyle = 'rgba(0, 200, 255, 0.14)'
      roundRect(ctx, px, py, pillW, pillH, 999)
      ctx.fill()
      ctx.strokeStyle = 'rgba(0, 200, 255, 0.35)'
      ctx.lineWidth = 1
      roundRect(ctx, px, py, pillW, pillH, 999)
      ctx.stroke()

      ctx.fillStyle = C.ink
      ctx.fillText(text, px + 14, py + 19)

      px += pillW + gap
    }
    y = rowBottom + 18
  }

  // How-to panel
  const panelTop = y
  ctx.fillStyle = C.panel
  roundRect(ctx, padX, panelTop, innerW, panelH, 14)
  ctx.fill()
  ctx.strokeStyle = C.line
  ctx.lineWidth = 1
  roundRect(ctx, padX, panelTop, innerW, panelH, 14)
  ctx.stroke()

  let py = panelTop + 28
  const panelQrSize = panelQrImg ? 140 : 0
  const panelQrCapH = panelQrImg ? 22 : 0
  const panelTextX = panelQrImg ? padX + 20 + panelQrSize + 16 : padX + 20
  const panelTextW = panelQrImg
    ? innerW - 40 - panelQrSize - 16
    : innerW - 40

  const floor =
    input.cheapest != null && Number.isFinite(input.cheapest)
      ? formatPrice(input.cheapest)
      : formatPrice(Math.min(...items.map((i) => i.price)))
  const qrHint = [floor, symbol, input.chainLabel].filter(Boolean).join(' · ')

  if (panelQrImg) {
    ctx.fillStyle = '#ffffff'
    roundRect(
      ctx,
      padX + 20,
      panelTop + 14,
      panelQrSize,
      panelQrSize + panelQrCapH,
      8,
    )
    ctx.fill()
    ctx.drawImage(panelQrImg, padX + 20, panelTop + 14, panelQrSize, panelQrSize)
    ctx.fillStyle = '#123456'
    ctx.font = `700 10px ${FONT_SANS}`
    ctx.textAlign = 'center'
    ctx.fillText(
      truncate(ctx, qrHint, panelQrSize - 8),
      padX + 20 + panelQrSize / 2,
      panelTop + 14 + panelQrSize + 14,
    )
    ctx.textAlign = 'left'
  }

  ctx.fillStyle = C.ink
  ctx.font = `600 15px ${FONT_SANS}`
  ctx.fillText(
    panelQrImg
      ? `Scan ${qrHint}`
      : `Send ${unit} on ${input.chainLabel} to this wallet`,
    panelTextX,
    py,
  )
  py += 22

  if (receive) {
    ctx.fillStyle = C.gold
    ctx.font = `500 14px ${FONT_SANS}`
    ctx.fillText(truncate(ctx, receive, panelTextW), panelTextX, py)
    py += 22
  }

  if (panelQrImg && cheapestUri) {
    ctx.fillStyle = C.soft
    ctx.font = `400 11px ${FONT_SANS}`
    ctx.fillText(
      truncate(ctx, cheapestUri, panelTextW),
      panelTextX,
      py,
    )
    py += 20
  }

  ctx.fillStyle = C.soft
  ctx.font = `400 13px ${FONT_SANS}`
  ctx.fillText(
    `Tip at least ${floor} ${symbol} · higher amounts unlock the next pattern up`,
    panelTextX,
    py,
  )
  y = panelTop + panelH + 28

  // Dynamic tile grid
  for (let i = 0; i < tiles.length; i++) {
    const col = i % grid.cols
    const row = Math.floor(i / grid.cols)
    const x = padX + col * (cardW + GRID_GAP)
    const top = y + row * (cardH + GRID_GAP)
    drawTile(
      ctx,
      tiles[i]!,
      x,
      top,
      cardW,
      cardH,
      symbol,
      i,
      input.chainLabel,
    )
  }

  // Footer
  const footY = H - 28
  ctx.strokeStyle = C.line
  ctx.beginPath()
  ctx.moveTo(padX, footY - 18)
  ctx.lineTo(W - padX, footY - 18)
  ctx.stroke()

  ctx.fillStyle = C.muted
  ctx.font = `400 12px ${FONT_SANS}`
  const toyNames = [
    ...new Set(items.map((r) => (r.forToy || '').trim()).filter(Boolean)),
  ]
  const countLabel =
    items.length === 1
      ? '1 pattern on this menu'
      : toyNames.length > 1
        ? `${toyNames.length} toys · ${items.length} patterns · ${grid.cols}×${grid.rows} · ${orientation}`
        : `${items.length} patterns · ${grid.cols}×${grid.rows} · ${orientation}`
  ctx.fillText(
    `${countLabel} · cheapest ${floor} ${symbol}`,
    padX,
    footY,
  )
  ctx.textAlign = 'right'
  ctx.fillText(`${brand} · local tip-to-buzz`, W - padX, footY)
  ctx.textAlign = 'left'

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('JPEG encode failed'))),
      'image/jpeg',
      0.93,
    )
  })

  const slug = (input.displayName.trim() || 'menu')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32)
  const day = new Date().toISOString().slice(0, 10)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${APP_SLUG}-tip-menu-${orientation}-${slug || 'menu'}-${day}.jpg`
  a.click()
  URL.revokeObjectURL(a.href)
}

