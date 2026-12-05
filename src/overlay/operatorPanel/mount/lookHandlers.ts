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
import { pushOverlayStyle } from '../../publish'
import { findTemplateByContent } from '../pageHtml'
import type { LookPreviewHandle } from '../../tipAlertPreview'
import type { StreamTipAlertHost } from '../types'
import type { LookMode } from './constants'

export type LookHandlers = {
  currentMode: () => LookMode
  setModeUi: (mode: LookMode, opts?: { silent?: boolean }) => void
  selectLookMode: (mode: LookMode) => void
  onTemplateChange: () => void
  readStyle: () => OverlayStyle
  writeForm: (s: OverlayStyle) => void
  saveStyle: () => Promise<boolean>
  refreshLookPreview: () => void
  flashLookPreviews: (parts: {
    title: string
    subtitle?: string
    eyebrow: string
    amount: number
    symbol: string
    source: string
  }) => void
}

/**
 * Built-in / template look form helpers for the stream tip alert panel.
 */
export function createLookHandlers(deps: {
  host: StreamTipAlertHost
  $: StreamTipAlertHost['el']
  lookPreview: LookPreviewHandle | null
  boardPreview: LookPreviewHandle | null
}): LookHandlers {
  const { host, $, lookPreview, boardPreview } = deps

  function refreshLookPreview() {
    const style = readStyle()
    const symbol = host.getChainSymbol()
    lookPreview?.refresh(style, symbol)
    boardPreview?.refresh(style, symbol)
  }

  function currentMode(): LookMode {
    const h = document.getElementById('obs-look-mode') as HTMLInputElement | null
    return h?.value === 'template' ? 'template' : 'builtin'
  }

  function updateTemplateBlurb() {
    const blurb = document.getElementById('obs-template-blurb')
    const sel = document.getElementById(
      'obs-template',
    ) as HTMLSelectElement | null
    if (!blurb || !sel) return
    const t = getOverlayTemplate(sel.value)
    blurb.textContent = t ? `${t.name} — ${t.blurb}` : ''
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
      walletMinAmount: Number($<HTMLInputElement>('obs-wallet-min').value),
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
    $<HTMLInputElement>('obs-wallet-min').value = String(s.walletMinAmount || 0)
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

  function saveStyle(): Promise<boolean> {
    const s = readStyle()
    host.setStyle(s)
    host.persist(s)
    refreshLookPreview()
    return pushOverlayStyle(s)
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

  return {
    currentMode,
    setModeUi,
    selectLookMode,
    onTemplateChange,
    readStyle,
    writeForm,
    saveStyle,
    refreshLookPreview,
    flashLookPreviews,
  }
}
