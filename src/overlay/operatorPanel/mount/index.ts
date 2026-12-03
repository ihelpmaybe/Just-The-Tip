import {
  defaultOverlayStyle,
  isCustomWindowStyle,
  normalizeOverlayStyle,
  type OverlayStyle,
  type OverlayTheme,
} from '../../style'
import {
  OVERLAY_TEMPLATES,
  getOverlayTemplate,
  type OverlayTemplate,
} from '../../templates'
import {
  fetchOverlayStatus,
  openOverlayPreview,
  overlayBrowserUrl,
  overlayPreviewUrl,
  overlayMenuBrowserUrl,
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
  type OverlayMenuLayout,
  type OverlayMenuStyle,
} from '../../menuStyle'
import { slimOverlayLadder } from '../../stage'
import {
  mountMenuPreview,
  mountMenuThumb,
  type MenuPreviewHandle,
} from '../../menuPreview'
import {
  defaultOverlayQr,
  normalizeOverlayQr,
  overlayQrSlideStarter,
  overlayQrSlideTitle,
  type OverlayQr,
} from '../../qrState'
import {
  overlayQrBrowserUrl,
  pushOverlayQr,
} from '../../qrPublish'
import {
  defaultPulsePackQrFlags,
  pulsePackStreamQrItems,
} from '../../pulseBundle'
import { findTemplateByContent } from '../pageHtml'
import { onBackdropDismiss } from '../../../utils/backdropDismiss'
import {
  mountLookPreview,
  type LookPreviewHandle,
} from '../../tipAlertPreview'
import '../../operatorPanel.css'
import type { StreamTipAlertApi, StreamTipAlertHost } from '../types'
import type { LookMode } from './constants'
import { wireMountDom } from './wireDom'

/**
 * Wire events for the stream tip alert panel (call once after shell HTML exists).
 */
export function mountStreamTipAlert(host: StreamTipAlertHost): StreamTipAlertApi {
  const $ = host.el
  const previewHost = document.getElementById('obs-look-preview')
  const boardPreviewHost = document.getElementById('obs-board-preview')
  const lookPreview: LookPreviewHandle | null = previewHost
    ? mountLookPreview(previewHost)
    : null
  const boardPreview: LookPreviewHandle | null = boardPreviewHost
    ? mountLookPreview(boardPreviewHost)
    : null
  const menuPreviewHost = document.getElementById('obs-menu-preview')
  const menuPreview: MenuPreviewHandle | null = menuPreviewHost
    ? mountMenuPreview(menuPreviewHost)
    : null
  const menuThumbs = new Map<string, MenuPreviewHandle>()
  for (const layout of OVERLAY_MENU_LAYOUTS) {
    const thumb = document.getElementById(`obs-menu-thumb-${layout.id}`)
    if (thumb) menuThumbs.set(layout.id, mountMenuThumb(thumb))
  }

  function liveMenuRows() {
    return slimOverlayLadder(host.getMenuOffers(), { featuredFirst: true })
  }

  function refreshLookPreview() {
    const style = readStyle()
    const symbol = host.getChainSymbol()
    lookPreview?.refresh(style, symbol)
    boardPreview?.refresh(style, symbol)
  }

  function refreshMenuPreview() {
    const s = readMenuStyle()
    const rows = liveMenuRows()
    menuPreview?.refresh(s, rows)
    for (const layout of OVERLAY_MENU_LAYOUTS) {
      menuThumbs.get(layout.id)?.refresh({ ...s, layout: layout.id }, rows)
    }
    const hint = document.getElementById('obs-menu-empty-hint')
    if (hint) {
      hint.hidden = rows.length > 0
    }
    document.querySelectorAll<HTMLButtonElement>('[data-menu-layout]').forEach((btn) => {
      const id = btn.getAttribute('data-menu-layout')
      const on = id === s.layout
      btn.classList.toggle('is-active', on)
      btn.setAttribute('aria-pressed', on ? 'true' : 'false')
    })
  }

  function currentMode(): LookMode {
    const h = document.getElementById('obs-look-mode') as HTMLInputElement | null
    return h?.value === 'template' ? 'template' : 'builtin'
  }

  function setModeUi(mode: LookMode, opts?: { silent?: boolean }) {
    const modeInput = document.getElementById(
      'obs-look-mode',
    ) as HTMLInputElement | null
    if (modeInput) modeInput.value = mode

    const tabBuiltin = document.getElementById('obs-tab-builtin')
    const tabTemplate = document.getElementById('obs-tab-template')
    const panelBuiltin = document.getElementById('obs-panel-builtin')
    const panelTemplate = document.getElementById('obs-panel-template')
    const pill = document.getElementById('obs-look-mode-pill')

    tabBuiltin?.classList.toggle('is-active', mode === 'builtin')
    tabTemplate?.classList.toggle('is-active', mode === 'template')
    tabBuiltin?.setAttribute('aria-selected', mode === 'builtin' ? 'true' : 'false')
    tabTemplate?.setAttribute(
      'aria-selected',
      mode === 'template' ? 'true' : 'false',
    )
    if (panelBuiltin) panelBuiltin.hidden = mode !== 'builtin'
    if (panelTemplate) panelTemplate.hidden = mode !== 'template'
    if (pill) {
      pill.textContent = mode === 'template' ? 'Templates' : 'Built-in'
      pill.classList.toggle('on', mode === 'template')
    }
    if (!opts?.silent) updateTemplateBlurb()
    refreshLookPreview()
  }

  function selectLookMode(mode: LookMode) {
    if (mode === currentMode()) {
      setModeUi(mode)
      return
    }
    if (mode === 'builtin') {
      clearTemplateFromForm()
      setModeUi('builtin')
      void saveStyle()
      $<HTMLElement>('obs-status').textContent =
        'Built-in themes — pick a color, then Send test tip'
    } else {
      setModeUi('template')
      const sel = document.getElementById(
        'obs-template',
      ) as HTMLSelectElement | null
      const existing = $<HTMLTextAreaElement>('obs-custom-html').value.trim()
      if (!existing) {
        const t = getOverlayTemplate(sel?.value || OVERLAY_TEMPLATES[0]!.id)
        if (t) applyTemplateToForm(t)
      }
      void saveStyle()
      updateTemplateBlurb()
      const t = getOverlayTemplate(
        (document.getElementById('obs-template') as HTMLSelectElement | null)
          ?.value || '',
      )
      $<HTMLElement>('obs-status').textContent = t
        ? `Template “${t.name}” — Send test tip (Open dark preview to see)`
        : 'Template packs'
    }
  }

  function updateTemplateBlurb() {
    const blurb = document.getElementById('obs-template-blurb')
    const sel = document.getElementById(
      'obs-template',
    ) as HTMLSelectElement | null
    if (!blurb || !sel) return
    const t = getOverlayTemplate(sel.value)
    blurb.textContent = t
      ? `${t.name} — ${t.blurb}`
      : ''
  }

  function applyTemplateToForm(t: OverlayTemplate) {
    $<HTMLTextAreaElement>('obs-custom-html').value = t.html
    $<HTMLTextAreaElement>('obs-custom-css').value = t.css
    if (t.position) $<HTMLSelectElement>('obs-position').value = t.position
    if (t.size) $<HTMLSelectElement>('obs-size').value = t.size
  }

  function clearTemplateFromForm() {
    $<HTMLTextAreaElement>('obs-custom-html').value = ''
    $<HTMLTextAreaElement>('obs-custom-css').value = ''
    const themeEl = $<HTMLSelectElement>('obs-theme')
    if (!themeEl.value || themeEl.value === 'custom') themeEl.value = 'cyan'
  }

  function readStyle(): OverlayStyle {
    const pos = document.getElementById(
      'obs-position',
    ) as HTMLSelectElement | null
    if (!pos) {
      return normalizeOverlayStyle(host.getStyle() || defaultOverlayStyle)
    }
    const mode = currentMode()
    let theme = $<HTMLSelectElement>('obs-theme').value as OverlayTheme
    let customHtml = $<HTMLTextAreaElement>('obs-custom-html').value
    let customCss = $<HTMLTextAreaElement>('obs-custom-css').value

    if (mode === 'builtin') {
      customHtml = ''
      customCss = ''
      if (theme === 'custom' || !theme) theme = 'cyan'
    } else {
      theme = 'custom'
    }

    return normalizeOverlayStyle({
      position: pos.value,
      theme,
      size: $<HTMLSelectElement>('obs-size').value,
      holdSec: Number($<HTMLInputElement>('obs-hold').value),
      eyebrow: $<HTMLInputElement>('obs-eyebrow').value,
      brand: $<HTMLInputElement>('obs-brand').value,
      walletMinAmount: Number(
        $<HTMLInputElement>('obs-wallet-min').value,
      ),
      poolMinAmount: Number($<HTMLInputElement>('obs-pool-min').value),
      showPattern: $<HTMLInputElement>('obs-show-pattern').checked,
      showPoolAlerts: $<HTMLInputElement>('obs-show-pool-alerts').checked,
      showPoolLabel: $<HTMLInputElement>('obs-show-pool-label').checked,
      showDryRun: $<HTMLInputElement>('obs-show-dry').checked,
      showStatus: $<HTMLInputElement>('obs-show-status').checked,
      showEco: $<HTMLInputElement>('obs-show-eco').checked,
      customHtml,
      customCss,
    })
  }

  function writeForm(s: OverlayStyle) {
    const mode: LookMode = isCustomWindowStyle(s) ? 'template' : 'builtin'
    $<HTMLSelectElement>('obs-position').value = s.position
    const themeWrite: OverlayTheme =
      s.theme === 'pink' || s.theme === 'gold' || s.theme === 'soft'
        ? s.theme
        : 'cyan'
    $<HTMLSelectElement>('obs-theme').value = themeWrite
    $<HTMLSelectElement>('obs-size').value = s.size
    $<HTMLInputElement>('obs-hold').value = String(s.holdSec)
    $<HTMLInputElement>('obs-eyebrow').value = s.eyebrow
    $<HTMLInputElement>('obs-brand').value = s.brand
    $<HTMLInputElement>('obs-wallet-min').value = String(
      s.walletMinAmount || 0,
    )
    $<HTMLInputElement>('obs-pool-min').value = String(s.poolMinAmount || 0)
    $<HTMLInputElement>('obs-show-pattern').checked = s.showPattern
    $<HTMLInputElement>('obs-show-pool-alerts').checked = s.showPoolAlerts
    $<HTMLInputElement>('obs-show-pool-label').checked = s.showPoolLabel
    $<HTMLInputElement>('obs-show-dry').checked = s.showDryRun
    $<HTMLInputElement>('obs-show-status').checked = s.showStatus
    $<HTMLInputElement>('obs-show-eco').checked = s.showEco !== false
    $<HTMLTextAreaElement>('obs-custom-html').value = s.customHtml || ''
    $<HTMLTextAreaElement>('obs-custom-css').value = s.customCss || ''

    const match = findTemplateByContent(s.customHtml || '', s.customCss || '')
    const tplSel = document.getElementById(
      'obs-template',
    ) as HTMLSelectElement | null
    if (tplSel && match) tplSel.value = match.id

    setModeUi(mode)
  }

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

  function saveStyle(): Promise<boolean> {
    const s = readStyle()
    host.setStyle(s)
    host.persist(s)
    refreshLookPreview()
    return pushOverlayStyle(s)
  }

  function readMenuStyle(): OverlayMenuStyle {
    const layoutEl = document.getElementById(
      'obs-menu-layout',
    ) as HTMLInputElement | null
    if (!layoutEl) {
      return normalizeOverlayMenuStyle(
        host.getMenuStyle() || defaultOverlayMenuStyle,
      )
    }
    const layout = (layoutEl.value || 'side') as OverlayMenuLayout
    return normalizeOverlayMenuStyle({
      layout,
      position: $<HTMLSelectElement>('obs-menu-position').value,
      size: $<HTMLSelectElement>('obs-menu-size').value,
      theme: $<HTMLSelectElement>('obs-menu-theme').value,
      opacity: Number($<HTMLInputElement>('obs-menu-opacity').value),
      maxRows: Number($<HTMLInputElement>('obs-menu-max-rows').value),
      headline: $<HTMLInputElement>('obs-menu-headline').value,
      brand: $<HTMLInputElement>('obs-menu-brand').value,
      featuredFirst: $<HTMLInputElement>('obs-menu-featured-first').checked,
      showNote: $<HTMLInputElement>('obs-menu-show-note').checked,
      showBlurb: $<HTMLInputElement>('obs-menu-show-blurb').checked,
    })
  }

  function writeMenuForm(s: OverlayMenuStyle) {
    const layoutEl = document.getElementById(
      'obs-menu-layout',
    ) as HTMLInputElement | null
    if (!layoutEl) return
    layoutEl.value = s.layout
    $<HTMLSelectElement>('obs-menu-position').value = s.position
    $<HTMLSelectElement>('obs-menu-size').value = s.size
    $<HTMLSelectElement>('obs-menu-theme').value = s.theme
    $<HTMLInputElement>('obs-menu-opacity').value = String(s.opacity)
    $<HTMLInputElement>('obs-menu-max-rows').value = String(s.maxRows)
    $<HTMLInputElement>('obs-menu-headline').value = s.headline
    $<HTMLInputElement>('obs-menu-brand').value = s.brand
    $<HTMLInputElement>('obs-menu-featured-first').checked = s.featuredFirst !== false
    $<HTMLInputElement>('obs-menu-show-note').checked = Boolean(s.showNote)
    $<HTMLInputElement>('obs-menu-show-blurb').checked = Boolean(s.showBlurb)
    const urlEl = document.getElementById(
      'obs-menu-url',
    ) as HTMLInputElement | null
    if (urlEl) urlEl.value = overlayMenuBrowserUrl()
  }

  function saveMenuStyle(): Promise<boolean> {
    const s = readMenuStyle()
    host.setMenuStyle(s)
    host.persistMenu(s)
    refreshMenuPreview()
    void pushOverlayLadder(liveMenuRows())
    return pushOverlayMenuStyle(s)
  }

  function readQr(): OverlayQr {
    const pos = document.getElementById('obs-qr-position') as HTMLSelectElement | null
    const live = {
      menuOffers: host.getMenuOffers(),
      menuSymbol: host.getChainSymbol(),
    }
    if (!pos) {
      return normalizeOverlayQr({
        ...defaultOverlayQr,
        ...host.getQr(),
        address: host.getReceiveAddress(),
        ...live,
      })
    }
    return normalizeOverlayQr({
      address: host.getReceiveAddress(),
      label: $<HTMLInputElement>('obs-qr-label').value,
      brand: $<HTMLInputElement>('obs-qr-brand').value,
      position: pos.value,
      size: $<HTMLSelectElement>('obs-qr-size').value,
      theme: $<HTMLSelectElement>('obs-qr-theme').value,
      showAddress: $<HTMLInputElement>('obs-qr-show-addr').checked,
      carousel: $<HTMLInputElement>('obs-qr-carousel').checked,
      dwellSec: Number($<HTMLInputElement>('obs-qr-dwell').value) || 7,
      slides: {
        qr: $<HTMLInputElement>('obs-qr-slide-qr').checked,
        brand: $<HTMLInputElement>('obs-qr-slide-brand').checked,
        menu: $<HTMLInputElement>('obs-qr-slide-menu').checked,
        eco: $<HTMLInputElement>('obs-qr-slide-eco').checked,
        how: $<HTMLInputElement>('obs-qr-slide-how').checked,
        pack: readPackFlags(),
      },
      slideHtml: host.getQr().slideHtml || {},
      customCss: $<HTMLTextAreaElement>('obs-qr-custom-css').value,
      ...live,
    })
  }

  function openSlideEditor(key: string) {
    const editor = document.getElementById('obs-qr-slide-editor')
    const keyEl = document.getElementById(
      'obs-qr-edit-key',
    ) as HTMLInputElement | null
    const ta = document.getElementById(
      'obs-qr-slide-html',
    ) as HTMLTextAreaElement | null
    const sum = document.getElementById('obs-qr-slide-editor-summary')
    const label = document.getElementById('obs-qr-slide-html-label')
    const st = document.getElementById('obs-qr-slide-edit-status')
    if (!editor || !keyEl || !ta) return
    const title =
      pulsePackStreamQrItems().find((it) => `pack:${it.id}` === key)?.label ||
      overlayQrSlideTitle(key)
    keyEl.value = key
    const stored = (host.getQr().slideHtml || {})[key]
    ta.value = stored?.trim() ? stored : overlayQrSlideStarter(key)
    if (sum) sum.textContent = `Edit HTML · ${title}`
    if (label) label.textContent = `${title} HTML`
    if (st) {
      st.textContent = stored?.trim()
        ? 'Custom HTML loaded — Save to keep edits'
        : 'Starter template shown — Save to use it (or Reset for built-in)'
    }
    editor.hidden = false
    editor.setAttribute('open', '')
    ta.focus()
  }

  function closeSlideEditor() {
    const editor = document.getElementById('obs-qr-slide-editor')
    const keyEl = document.getElementById(
      'obs-qr-edit-key',
    ) as HTMLInputElement | null
    if (keyEl) keyEl.value = ''
    if (editor) {
      editor.hidden = true
      editor.removeAttribute('open')
    }
  }

  function markSlideEditButtons() {
    const map = host.getQr().slideHtml || {}
    document.querySelectorAll<HTMLButtonElement>('[data-slide-edit]').forEach((btn) => {
      const k = btn.getAttribute('data-slide-edit') || ''
      btn.classList.toggle('is-custom', Boolean(map[k]?.trim()))
      btn.title = map[k]?.trim()
        ? 'Custom HTML set — click to edit'
        : 'Edit HTML for this slide'
    })
  }

  async function saveSlideHtmlFromEditor() {
    const keyEl = document.getElementById(
      'obs-qr-edit-key',
    ) as HTMLInputElement | null
    const ta = document.getElementById(
      'obs-qr-slide-html',
    ) as HTMLTextAreaElement | null
    const key = keyEl?.value?.trim()
    if (!key || !ta) return
    const map = { ...(host.getQr().slideHtml || {}) }
    const html = ta.value.trim()
    if (html) map[key] = html
    else delete map[key]
    const base = readQr()
    const q = normalizeOverlayQr({ ...base, slideHtml: map })
    host.setQr(q)
    host.persistQr(q)
    const pushed = await pushOverlayQr({
      ...q,
      menuOffers: host.getMenuOffers(),
      menuSymbol: host.getChainSymbol(),
    })
    markSlideEditButtons()
    const st = document.getElementById('obs-qr-slide-edit-status')
    if (st) {
      st.textContent = !pushed
        ? 'Could not push to hub'
        : html
          ? 'Saved — open dark preview to check the slide'
          : 'Built-in layout restored for this slide'
    }
  }

  async function resetSlideHtml() {
    const keyEl = document.getElementById(
      'obs-qr-edit-key',
    ) as HTMLInputElement | null
    const ta = document.getElementById(
      'obs-qr-slide-html',
    ) as HTMLTextAreaElement | null
    const key = keyEl?.value?.trim()
    if (!key) return
    const map = { ...(host.getQr().slideHtml || {}) }
    delete map[key]
    const base = readQr()
    const q = normalizeOverlayQr({ ...base, slideHtml: map })
    host.setQr(q)
    host.persistQr(q)
    if (ta) ta.value = overlayQrSlideStarter(key)
    await pushOverlayQr({
      ...q,
      menuOffers: host.getMenuOffers(),
      menuSymbol: host.getChainSymbol(),
    })
    markSlideEditButtons()
    const st = document.getElementById('obs-qr-slide-edit-status')
    if (st) st.textContent = 'Back to built-in layout for this slide'
  }

  function readPackFlags(): Record<string, boolean> {
    const pack = defaultPulsePackQrFlags()
    for (const it of pulsePackStreamQrItems()) {
      const el = document.getElementById(
        `obs-qr-pack-${it.id}`,
      ) as HTMLInputElement | null
      if (el) pack[it.id] = el.checked
    }
    return pack
  }

  function qrForHub(q?: OverlayQr): OverlayQr {
    return normalizeOverlayQr({
      ...(q || host.getQr()),
      address: host.getReceiveAddress(),
      menuOffers: host.getMenuOffers(),
      menuSymbol: host.getChainSymbol(),
    })
  }

  /** Push the current QR config plus the latest live menu offers to OBS. */
  async function pushQrToHub(q?: OverlayQr): Promise<boolean> {
    return pushOverlayQr(qrForHub(q))
  }

  function persistQrState(q: OverlayQr) {
    const stored = normalizeOverlayQr({
      ...q,
      address: host.getReceiveAddress(),
      menuOffers: [],
    })
    host.setQr(stored)
    host.persistQr(stored)
    return stored
  }

  function setQrEnabledPill(on: boolean) {
    const pill = document.getElementById(
      'obs-qr-enabled-pill',
    ) as HTMLButtonElement | null
    if (!pill) return
    pill.textContent = on ? 'ON' : 'OFF'
    pill.classList.toggle('on', on)
    pill.classList.toggle('off', !on)
    pill.setAttribute('aria-pressed', on ? 'true' : 'false')
    pill.title = on ? 'Turn QR carousel off' : 'Turn QR carousel on'
  }

  /** False until paint() copies saved ticks into the checkboxes. */
  let qrFormHydrated = false

  function writeQrForm(q: OverlayQr) {
    const addr = host.getReceiveAddress().trim()
    $<HTMLInputElement>('obs-qr-url').value = overlayQrBrowserUrl()
    $<HTMLInputElement>('obs-qr-label').value = q.label || defaultOverlayQr.label
    $<HTMLInputElement>('obs-qr-brand').value = q.brand || ''
    $<HTMLSelectElement>('obs-qr-position').value = q.position
    $<HTMLSelectElement>('obs-qr-size').value = q.size
    $<HTMLSelectElement>('obs-qr-theme').value = q.theme
    $<HTMLInputElement>('obs-qr-show-addr').checked = q.showAddress !== false
    $<HTMLInputElement>('obs-qr-carousel').checked = q.carousel !== false
    $<HTMLInputElement>('obs-qr-dwell').value = String(q.dwellSec || 7)
    const slides = q.slides || defaultOverlayQr.slides
    $<HTMLInputElement>('obs-qr-slide-qr').checked = slides.qr !== false
    $<HTMLInputElement>('obs-qr-slide-brand').checked = slides.brand !== false
    $<HTMLInputElement>('obs-qr-slide-menu').checked = slides.menu !== false
    $<HTMLInputElement>('obs-qr-slide-eco').checked = slides.eco !== false
    $<HTMLInputElement>('obs-qr-slide-how').checked = slides.how !== false
    const pack = slides.pack || defaultPulsePackQrFlags()
    for (const it of pulsePackStreamQrItems()) {
      const el = document.getElementById(
        `obs-qr-pack-${it.id}`,
      ) as HTMLInputElement | null
      if (el) el.checked = pack[it.id] === true
    }
    $<HTMLTextAreaElement>('obs-qr-custom-css').value = q.customCss || ''
    markSlideEditButtons()
    setQrEnabledPill(q.enabled)
    const hint = document.getElementById('obs-qr-addr-hint')
    if (hint) {
      const n = (q.menuOffers || host.getMenuOffers()).length
      const addrBit = addr
        ? `Encoding receive wallet ${addr.slice(0, 8)}…${addr.slice(-4)}`
        : 'No receive wallet set yet — add one on Home.'
      hint.textContent =
        n > 0
          ? `${addrBit} · tip menu carousel has ${n} pattern${n === 1 ? '' : 's'}`
          : slides.menu !== false
            ? `${addrBit} · Tip menu is on but no patterns yet — enable toys/patterns on Tip menu`
            : `${addrBit} · tick Tip QR or a pack website link below`
    }
    qrFormHydrated = true
  }

  async function syncQr(): Promise<void> {
    const q = persistQrState(qrFormHydrated ? readQr() : host.getQr())
    const pushed = await pushQrToHub(q)
    setQrEnabledPill(q.enabled)
    const st = document.getElementById('obs-qr-status')
    if (st) {
      if (!pushed) {
        st.textContent = 'Could not push QR to hub'
      } else if (!q.carousel) {
        st.textContent = 'QR overlay off for OBS — turn QR carousel on to show it'
      } else if (!q.enabled) {
        st.textContent =
          'Hidden in OBS — tick at least one slide or pack QR below'
      } else if (!q.address.trim()) {
        st.textContent =
          'On, but tip QR needs a receive address in Settings (other slides still rotate)'
      } else {
        st.textContent =
          'On for OBS · open dark preview to watch the rotation'
      }
    }
  }

  async function syncQrFromForm(): Promise<void> {
    qrFormHydrated = true
    const q = persistQrState(readQr())
    const pushed = await pushQrToHub(q)
    setQrEnabledPill(q.enabled)
    const st = document.getElementById('obs-qr-status')
    if (st) {
      if (!pushed) {
        st.textContent = 'Could not push QR to hub'
      } else if (!q.carousel) {
        st.textContent = 'QR overlay off for OBS — turn QR carousel on to show it'
      } else if (!q.enabled) {
        st.textContent =
          'Hidden in OBS — tick at least one slide or pack QR below'
      } else if (!q.address.trim()) {
        st.textContent =
          'On, but tip QR needs a receive address in Settings (other slides still rotate)'
      } else {
        st.textContent =
          'On for OBS · open dark preview to watch the rotation'
      }
    }
  }

  function paint() {
    const s = normalizeOverlayStyle(host.getStyle() || defaultOverlayStyle)
    host.setStyle(s)
    $<HTMLInputElement>('obs-overlay-url').value = overlayBrowserUrl()
    writeForm(s)
    void pushOverlayStyle(s)
    qrFormHydrated = false
    const q = normalizeOverlayQr({
      ...defaultOverlayQr,
      ...host.getQr(),
      address: host.getReceiveAddress(),
    })
    writeQrForm(q)
    void pushQrToHub(q)
    const menu = normalizeOverlayMenuStyle(
      host.getMenuStyle() || defaultOverlayMenuStyle,
    )
    writeMenuForm(menu)
    void pushOverlayMenuStyle(menu)
    void pushOverlayLadder(liveMenuRows())
    void refreshStatus()
    refreshLookPreview()
    refreshMenuPreview()
  }

  function syncHub() {
    void pushOverlayStyle(
      normalizeOverlayStyle(host.getStyle() || defaultOverlayStyle),
    )
    const q = qrFormHydrated && host.isPageActive() ? readQr() : host.getQr()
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

  function onTemplateChange() {
    if (currentMode() !== 'template') return
    const sel = document.getElementById(
      'obs-template',
    ) as HTMLSelectElement | null
    const t = getOverlayTemplate(sel?.value || '')
    if (!t) return
    applyTemplateToForm(t)
    updateTemplateBlurb()
    void saveStyle()
    $<HTMLElement>('obs-status').textContent =
      `Switched to “${t.name}” · preview updated above`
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

  function flashLookPreviews(parts: {
    title: string
    subtitle?: string
    eyebrow: string
    amount: number
    symbol: string
    source: string
  }) {
    const style = readStyle()
    const tipParts = {
      title: parts.title,
      subtitle: parts.subtitle || '',
      eyebrow: parts.eyebrow,
      brand: String(style.brand || '').trim(),
      amount: parts.amount,
      symbol: parts.symbol,
      source: parts.source,
    }
    lookPreview?.flash(style, tipParts)
    boardPreview?.flash(style, tipParts)
  }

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
    $, host, lookPreview, boardPreview, paint, readStyle, saveStyle, syncQr, readQr,
    readMenuStyle, saveMenuStyle, syncHub, notify, refreshStatus, syncQrFromForm,
    pushQrToHub, openSlideEditor, closeSlideEditor, saveSlideHtmlFromEditor,
    resetSlideHtml, selectLookMode, openBrandingModal, closeBrandingModal,
    flashLookPreviews, publishOperatorTest, currentMode, onTemplateChange, setModeUi,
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
