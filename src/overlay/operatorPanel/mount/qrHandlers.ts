import {
  defaultOverlayQr,
  normalizeOverlayQr,
  overlayQrSlideStarter,
  overlayQrSlideTitle,
  type OverlayQr,
} from '../../qrState'
import { overlayQrBrowserUrl, pushOverlayQr } from '../../qrPublish'
import {
  defaultPulsePackQrFlags,
  pulsePackStreamQrItems,
} from '../../pulseBundle'
import type { StreamTipAlertHost } from '../types'

export type QrHandlers = {
  readQr: () => OverlayQr
  writeQrForm: (q: OverlayQr) => void
  syncQr: () => Promise<void>
  syncQrFromForm: () => Promise<void>
  pushQrToHub: (q?: OverlayQr) => Promise<boolean>
  openSlideEditor: (key: string) => void
  closeSlideEditor: () => void
  saveSlideHtmlFromEditor: () => Promise<void>
  resetSlideHtml: () => Promise<void>
  /** Call before paint() reloads form ticks from saved state. */
  resetHydrated: () => void
  isHydrated: () => boolean
}

/**
 * QR overlay form + slide-editor helpers for the stream tip alert panel.
 */
export function createQrHandlers(
  host: StreamTipAlertHost,
  $: StreamTipAlertHost['el'],
): QrHandlers {
  /** False until paint() / writeQrForm copies saved ticks into the checkboxes. */
  let qrFormHydrated = false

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

  function readQr(): OverlayQr {
    const pos = document.getElementById(
      'obs-qr-position',
    ) as HTMLSelectElement | null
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

  function markSlideEditButtons() {
    const map = host.getQr().slideHtml || {}
    document
      .querySelectorAll<HTMLButtonElement>('[data-slide-edit]')
      .forEach((btn) => {
        const k = btn.getAttribute('data-slide-edit') || ''
        btn.classList.toggle('is-custom', Boolean(map[k]?.trim()))
        btn.title = map[k]?.trim()
          ? 'Custom HTML set — click to edit'
          : 'Edit HTML for this slide'
      })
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

  function qrForHub(q?: OverlayQr): OverlayQr {
    return normalizeOverlayQr({
      ...(q || host.getQr()),
      address: host.getReceiveAddress(),
      menuOffers: host.getMenuOffers(),
      menuSymbol: host.getChainSymbol(),
    })
  }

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

  function writeStatus(text: string) {
    const st = document.getElementById('obs-qr-status')
    if (st) st.textContent = text
  }

  function statusForQr(q: OverlayQr, pushed: boolean): string {
    if (!pushed) return 'Could not push QR to hub'
    if (!q.carousel) {
      return 'QR overlay off for OBS — turn QR carousel on to show it'
    }
    if (!q.enabled) {
      return 'Hidden in OBS — tick at least one slide or pack QR below'
    }
    if (!q.address.trim()) {
      return 'On, but tip QR needs a receive address in Settings (other slides still rotate)'
    }
    return 'On for OBS · open dark preview to watch the rotation'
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
    writeStatus(statusForQr(q, pushed))
  }

  async function syncQrFromForm(): Promise<void> {
    qrFormHydrated = true
    const q = persistQrState(readQr())
    const pushed = await pushQrToHub(q)
    setQrEnabledPill(q.enabled)
    writeStatus(statusForQr(q, pushed))
  }

  return {
    readQr,
    writeQrForm,
    syncQr,
    syncQrFromForm,
    pushQrToHub,
    openSlideEditor,
    closeSlideEditor,
    saveSlideHtmlFromEditor,
    resetSlideHtml,
    resetHydrated: () => {
      qrFormHydrated = false
    },
    isHydrated: () => qrFormHydrated,
  }
}
