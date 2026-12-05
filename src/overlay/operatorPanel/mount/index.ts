import {
  defaultOverlayStyle,
  normalizeOverlayStyle,
} from '../../style'
import {
  fetchOverlayStatus,
  openOverlayPreview,
  overlayBrowserUrl,
  overlayPreviewUrl,
  publishOverlayTipDetailed,
  pushOverlayStyle,
  pushOverlayMenuStyle,
  pushOverlayLadder,
  type OverlayTipPayload,
} from '../../publish'
import { copyTextToClipboard } from '../../../utils/clipboard'
import {
  OVERLAY_MENU_LAYOUTS,
  defaultOverlayMenuStyle,
  normalizeOverlayMenuStyle,
} from '../../menuStyle'
import {
  mountMenuPreview,
  mountMenuThumb,
  type MenuPreviewHandle,
} from '../../menuPreview'
import { defaultOverlayQr, normalizeOverlayQr } from '../../qrState'
import { onBackdropDismiss } from '../../../utils/backdropDismiss'
import { mountLookPreview } from '../../tipAlertPreview'
import '../../operatorPanel.css'
import type { StreamTipAlertApi, StreamTipAlertHost } from '../types'
import { wireMountDom } from './wireDom'
import { createLookHandlers } from './lookHandlers'
import { createMenuHandlers } from './menuHandlers'
import { createQrHandlers } from './qrHandlers'

/**
 * Wire events for the stream tip alert panel (call once after shell HTML exists).
 */
export function mountStreamTipAlert(host: StreamTipAlertHost): StreamTipAlertApi {
  const $ = host.el
  const previewHost = document.getElementById('obs-look-preview')
  const boardPreviewHost = document.getElementById('obs-board-preview')
  const lookPreview = previewHost ? mountLookPreview(previewHost) : null
  const boardPreview = boardPreviewHost
    ? mountLookPreview(boardPreviewHost)
    : null
  const menuPreviewHost = document.getElementById('obs-menu-preview')
  const menuPreview = menuPreviewHost
    ? mountMenuPreview(menuPreviewHost)
    : null
  const menuThumbs = new Map<string, MenuPreviewHandle>()
  for (const layout of OVERLAY_MENU_LAYOUTS) {
    const thumb = document.getElementById(`obs-menu-thumb-${layout.id}`)
    if (thumb) menuThumbs.set(layout.id, mountMenuThumb(thumb))
  }

  const look = createLookHandlers({ host, $, lookPreview, boardPreview })
  const menu = createMenuHandlers({ host, $, menuPreview, menuThumbs })
  const qr = createQrHandlers(host, $)

  const {
    currentMode,
    setModeUi,
    selectLookMode,
    onTemplateChange,
    readStyle,
    writeForm,
    saveStyle,
    refreshLookPreview,
    flashLookPreviews,
  } = look
  const {
    readMenuStyle,
    writeMenuForm,
    saveMenuStyle,
    refreshMenuPreview,
    liveMenuRows,
  } = menu
  const {
    readQr,
    writeQrForm,
    syncQr,
    syncQrFromForm,
    pushQrToHub,
    openSlideEditor,
    closeSlideEditor,
    saveSlideHtmlFromEditor,
    resetSlideHtml,
    resetHydrated,
    isHydrated,
  } = qr

  async function refreshStatus() {
    const st = $<HTMLElement>('obs-status')
    const pill = $<HTMLElement>('obs-clients-pill')
    const url = overlayBrowserUrl()
    const { clients, ok } = await fetchOverlayStatus()
    if (!ok) {
      pill.textContent = 'offline'
      pill.classList.remove('on')
      st.textContent =
        'Could not reach overlay API — keep the Just The Tip dev server running'
      return
    }
    pill.textContent =
      clients === 0
        ? '0 watching'
        : clients === 1
          ? '1 watching'
          : `${clients} watching`
    pill.classList.toggle('on', clients > 0)
    st.textContent =
      clients > 0
        ? `OBS (or a preview tab) connected · tips will show live`
        : `No OBS yet · paste ${url} as Browser Source, or Open dark preview`
  }

  function paint() {
    const s = normalizeOverlayStyle(host.getStyle() || defaultOverlayStyle)
    host.setStyle(s)
    $<HTMLInputElement>('obs-overlay-url').value = overlayBrowserUrl()
    writeForm(s)
    void pushOverlayStyle(s)
    resetHydrated()
    const q = normalizeOverlayQr({
      ...defaultOverlayQr,
      ...host.getQr(),
      address: host.getReceiveAddress(),
    })
    writeQrForm(q)
    void pushQrToHub(q)
    const menuStyle = normalizeOverlayMenuStyle(
      host.getMenuStyle() || defaultOverlayMenuStyle,
    )
    writeMenuForm(menuStyle)
    void pushOverlayMenuStyle(menuStyle)
    void pushOverlayLadder(liveMenuRows())
    void refreshStatus()
    refreshLookPreview()
    refreshMenuPreview()
  }

  function syncHub() {
    void pushOverlayStyle(
      normalizeOverlayStyle(host.getStyle() || defaultOverlayStyle),
    )
    const q = isHydrated() && host.isPageActive() ? readQr() : host.getQr()
    void pushQrToHub(q)
    void pushOverlayMenuStyle(
      normalizeOverlayMenuStyle(
        host.getMenuStyle() || defaultOverlayMenuStyle,
      ),
    )
    void pushOverlayLadder(liveMenuRows())
  }

  async function notify(tip: OverlayTipPayload) {
    const r = await publishOverlayTipDetailed(tip)
    return r.ok && !r.filtered
  }

  function brandingStatus(msg: string) {
    const st = document.getElementById('obs-branding-status')
    if (st) st.textContent = msg
  }

  function openBrandingModal() {
    const modal = document.getElementById('obs-branding-modal')
    if (!modal) return
    modal.hidden = false
    brandingStatus('')
    document.getElementById('btn-obs-branding-close')?.focus()
  }

  function closeBrandingModal() {
    const modal = document.getElementById('obs-branding-modal')
    if (modal) modal.hidden = true
  }

  document
    .getElementById('btn-obs-branding')
    ?.addEventListener('click', () => openBrandingModal())
  document
    .getElementById('btn-obs-branding-close')
    ?.addEventListener('click', () => closeBrandingModal())
  const brandingBackdrop = document.getElementById('obs-branding-modal')
  if (brandingBackdrop) {
    onBackdropDismiss(brandingBackdrop, closeBrandingModal)
  }

  document
    .getElementById('btn-obs-branding-eco-on')
    ?.addEventListener('click', () => {
      const el = document.getElementById(
        'obs-show-eco',
      ) as HTMLInputElement | null
      if (el) {
        el.checked = true
        void saveStyle()
      }
      brandingStatus(
        'On. Copy OBS URL on the main page, then Send test tip to confirm.',
      )
    })

  $('btn-obs-copy').addEventListener('click', async () => {
    const url = overlayBrowserUrl()
    const st = $<HTMLElement>('obs-status')
    const ok = await copyTextToClipboard(url)
    if (ok) {
      st.textContent = 'Copied OBS URL (transparent background)'
      return
    }
    $<HTMLInputElement>('obs-overlay-url').select()
    st.textContent = 'Select the URL and copy (Ctrl+C)'
  })

  $('btn-obs-open').addEventListener('click', () => {
    openOverlayPreview(overlayPreviewUrl())
    window.setTimeout(() => void refreshStatus(), 600)
    $<HTMLElement>('obs-status').textContent =
      'Dark preview opened — Send test tip; OBS should still use the transparent URL'
  })

  async function publishOperatorTest(
    tip: OverlayTipPayload,
    opts: { eyebrow: string },
  ) {
    let r = await publishOverlayTipDetailed({ ...tip, force: true })
    if (r.ok && !r.filtered && r.clients === 0) {
      openOverlayPreview(overlayPreviewUrl())
      await new Promise((resolve) => window.setTimeout(resolve, 900))
      r = await publishOverlayTipDetailed({ ...tip, force: true })
    }
    if (r.ok && !r.filtered) {
      flashLookPreviews({
        title: tip.title || `${tip.amount} ${tip.symbol}`,
        subtitle: tip.subtitle,
        eyebrow: opts.eyebrow,
        amount: tip.amount,
        symbol: tip.symbol,
        source: tip.source || 'test',
      })
    }
    return r
  }

  wireMountDom({
    $,
    host,
    lookPreview,
    boardPreview,
    paint,
    readStyle,
    saveStyle,
    syncQr,
    readQr,
    readMenuStyle,
    saveMenuStyle,
    syncHub,
    notify,
    refreshStatus,
    syncQrFromForm,
    pushQrToHub,
    openSlideEditor,
    closeSlideEditor,
    saveSlideHtmlFromEditor,
    resetSlideHtml,
    selectLookMode,
    openBrandingModal,
    closeBrandingModal,
    flashLookPreviews,
    publishOperatorTest,
    currentMode,
    onTemplateChange,
    setModeUi,
  })

  const poll = window.setInterval(() => {
    if (host.isPageActive()) void refreshStatus()
  }, 4000)

  syncHub()

  return {
    paint,
    readStyle,
    saveStyle,
    syncQr,
    readQr,
    readMenuStyle,
    saveMenuStyle,
    syncHub,
    notify,
    dispose: () => {
      window.clearInterval(poll)
      closeBrandingModal()
    },
  }
}
