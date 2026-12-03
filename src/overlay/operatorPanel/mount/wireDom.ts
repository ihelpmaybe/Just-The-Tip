import {
  openOverlayPreview,
  overlayMenuBrowserUrl,
  overlayMenuPreviewUrl,
  type OverlayTipPayload,
  type PublishOverlayResult,
} from '../../publish'
import { overlayQrBrowserUrl, overlayQrPreviewUrl } from '../../qrPublish'
import { copyTextToClipboard } from '../../../utils/clipboard'
import { pulsePackStreamQrItems } from '../../pulseBundle'
import { FORM_IDS } from './constants'
import type { LookMode } from './constants'
import type { StreamTipAlertHost } from '../types'

export type MountDomDeps = {
  $: StreamTipAlertHost['el']
  host: StreamTipAlertHost
  lookPreview: import('../../tipAlertPreview').LookPreviewHandle | null
  boardPreview: import('../../tipAlertPreview').LookPreviewHandle | null
  paint: () => void
  readStyle: () => import('../../style').OverlayStyle
  saveStyle: () => void | Promise<boolean>
  syncQr: () => void
  readQr: () => import('../../qrState').OverlayQr
  readMenuStyle: () => import('../../menuStyle').OverlayMenuStyle
  saveMenuStyle: () => void | Promise<boolean>
  syncHub: () => void
  notify: (p: OverlayTipPayload) => void
  refreshStatus: () => void | Promise<unknown>
  syncQrFromForm: () => void
  pushQrToHub: () => void | Promise<boolean>
  openSlideEditor: (key: string) => void
  closeSlideEditor: () => void
  saveSlideHtmlFromEditor: () => void | Promise<unknown>
  resetSlideHtml: () => void | Promise<unknown>
  selectLookMode: (mode: LookMode) => void
  openBrandingModal: () => void
  closeBrandingModal: () => void
  flashLookPreviews: (parts: {
    title: string
    subtitle?: string
    eyebrow: string
    amount: number
    symbol: string
    source: string
  }) => void
  publishOperatorTest: (
    tip: OverlayTipPayload,
    opts: { eyebrow: string },
  ) => Promise<PublishOverlayResult>
  currentMode: () => LookMode
  onTemplateChange: () => void
  setModeUi: (mode: LookMode) => void
}

export function wireMountDom(deps: MountDomDeps): void {
  const {
    $,
    host,
    saveStyle,
    saveMenuStyle,
    syncQr,
    pushQrToHub,
    refreshStatus,
    syncQrFromForm,
    openSlideEditor,
    closeSlideEditor,
    saveSlideHtmlFromEditor,
    resetSlideHtml,
    selectLookMode,
    publishOperatorTest,
    currentMode,
    onTemplateChange,
    setModeUi,
  } = deps

  $('btn-obs-test').addEventListener('click', () => {
    void (async () => {
      const st = $<HTMLElement>('obs-status')
      st.textContent = 'Sending test tip…'
      await saveStyle()
      const style = host.getStyle()
      const symbol = host.getChainSymbol()
      const r = await publishOperatorTest(
        {
          id: `test-${Date.now()}`,
          amount: 1000,
          symbol,
          title: `1,000 ${symbol}`,
          subtitle: style?.showPattern ? 'Test alert · stream tip' : undefined,
          source: 'test',
          dryRun: false,
          usd: 8,
          force: true,
        },
        { eyebrow: 'Test tip' },
      )
      if (!r.ok) {
        st.textContent = r.error
          ? `Test tip failed: ${r.error}`
          : 'Test tip failed — is the server running?'
      } else if (r.filtered) {
        st.textContent =
          'Filtered (min amount?) — lower min amount or check Look filters'
      } else if (r.clients === 0) {
        st.textContent =
          'Tip sent · preview opened — if you still see nothing, check the dark preview window'
      } else {
        st.textContent = `Test tip sent · ${r.clients} watching`
      }
      void refreshStatus()
    })()
  })

  $('btn-obs-test-pool').addEventListener('click', () => {
    void (async () => {
      const st = $<HTMLElement>('obs-status')
      st.textContent = 'Sending test pool swap…'
      await saveStyle()
      const style = host.getStyle()
      const r = await publishOperatorTest(
        {
          id: `pool-test-${Date.now()}`,
          amount: 2500,
          symbol: 'WPLS',
          title: '2,500 WPLS',
          subtitle: style?.showPoolLabel
            ? 'PulseX · test pool swap'
            : 'Test pool swap',
          source: 'pool',
          eventKind: 'swap',
          dryRun: false,
          usd: 12,
          force: true,
        },
        { eyebrow: 'Test pool swap' },
      )
      if (!r.ok) {
        st.textContent = r.error
          ? `Test pool swap failed: ${r.error}`
          : 'Test pool swap failed — is the server running?'
      } else if (r.filtered) {
        st.textContent =
          'Filtered — tick “Show pool / chain event alerts” and lower the chain event alert minimum'
      } else if (r.clients === 0) {
        st.textContent =
          'Pool test sent · preview opened — check the dark preview window'
      } else {
        st.textContent = `Test pool swap sent · ${r.clients} watching`
      }
      void refreshStatus()
    })()
  })

  document.getElementById('btn-obs-qr-copy')?.addEventListener('click', async () => {
    const url = overlayQrBrowserUrl()
    const st = document.getElementById('obs-qr-status')
    const ok = await copyTextToClipboard(url)
    if (ok) {
      if (st) st.textContent = 'Copied QR OBS URL'
      return
    }
    $<HTMLInputElement>('obs-qr-url').select()
    if (st) st.textContent = 'Select the QR URL and copy (Ctrl+C)'
  })

  document.getElementById('btn-obs-qr-open')?.addEventListener('click', () => {
    void Promise.resolve(host.isPageActive() ? syncQr() : pushQrToHub()).then(() => {
      openOverlayPreview(overlayQrPreviewUrl())
      const st = document.getElementById('obs-qr-status')
      if (st) {
        st.textContent =
          'Dark QR preview opened — OBS uses the URL without ?preview'
      }
    })
  })

  document.getElementById('btn-obs-menu-copy')?.addEventListener('click', async () => {
    const url = overlayMenuBrowserUrl()
    const st = document.getElementById('obs-menu-status')
    const ok = await copyTextToClipboard(url)
    if (ok) {
      if (st) st.textContent = 'Copied tip menu OBS URL (transparent background)'
      return
    }
    const input = document.getElementById(
      'obs-menu-url',
    ) as HTMLInputElement | null
    input?.select()
    if (st) st.textContent = 'Select the URL and copy (Ctrl+C)'
  })

  document.getElementById('btn-obs-menu-open')?.addEventListener('click', () => {
    void Promise.resolve(saveMenuStyle()).then(() => {
      openOverlayPreview(overlayMenuPreviewUrl())
      const st = document.getElementById('obs-menu-status')
      if (st) {
        st.textContent =
          'Dark tip menu preview opened — OBS uses the URL without ?preview'
      }
    })
  })

  document.querySelectorAll<HTMLButtonElement>('[data-menu-layout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-menu-layout') || 'side'
      const hidden = document.getElementById(
        'obs-menu-layout',
      ) as HTMLInputElement | null
      if (hidden) hidden.value = id
      void saveMenuStyle()
      const st = document.getElementById('obs-menu-status')
      if (st) st.textContent = 'Layout updated — OBS follows without a reload'
    })
  })

  document.getElementById('obs-qr-enabled-pill')?.addEventListener('click', () => {
    const toggle = document.getElementById(
      'obs-qr-carousel',
    ) as HTMLInputElement | null
    if (!toggle) return
    toggle.checked = !toggle.checked
    void syncQrFromForm()
  })

  document.querySelectorAll<HTMLElement>('.obs-look-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = (btn.dataset.lookMode === 'template' ? 'template' : 'builtin') as LookMode
      selectLookMode(mode)
    })
  })
  document
    .getElementById('obs-template')
    ?.addEventListener('change', onTemplateChange)

  for (const id of FORM_IDS) {
    const el = document.getElementById(id)
    el?.addEventListener('change', () => {
      if (
        (id === 'obs-custom-html' || id === 'obs-custom-css') &&
        currentMode() === 'builtin'
      ) {
        selectLookMode('template')
        return
      }
      void saveStyle()
    })
    el?.addEventListener('input', () => {
      if (
        id === 'obs-eyebrow' ||
        id === 'obs-brand' ||
        id === 'obs-custom-html' ||
        id === 'obs-custom-css'
      ) {
        window.clearTimeout((el as HTMLElement & { _t?: number })._t)
        ;(el as HTMLElement & { _t?: number })._t = window.setTimeout(() => {
          if (
            (id === 'obs-custom-html' || id === 'obs-custom-css') &&
            currentMode() === 'builtin' &&
            ($<HTMLTextAreaElement>('obs-custom-html').value.trim() ||
              $<HTMLTextAreaElement>('obs-custom-css').value.trim())
          ) {
            setModeUi('template')
          }
          void saveStyle()
        }, 400)
      }
    })
  }

  const MENU_IDS = [
    'obs-menu-position',
    'obs-menu-size',
    'obs-menu-theme',
    'obs-menu-opacity',
    'obs-menu-max-rows',
    'obs-menu-headline',
    'obs-menu-brand',
    'obs-menu-featured-first',
    'obs-menu-show-note',
    'obs-menu-show-blurb',
  ] as const
  for (const id of MENU_IDS) {
    const el = document.getElementById(id)
    el?.addEventListener('change', () => void saveMenuStyle())
    el?.addEventListener('input', () => {
      window.clearTimeout((el as HTMLElement & { _t?: number })._t)
      ;(el as HTMLElement & { _t?: number })._t = window.setTimeout(
        () => void saveMenuStyle(),
        400,
      )
    })
  }

  const QR_IDS = [
    'obs-qr-label',
    'obs-qr-brand',
    'obs-qr-position',
    'obs-qr-size',
    'obs-qr-theme',
    'obs-qr-show-addr',
    'obs-qr-carousel',
    'obs-qr-dwell',
    'obs-qr-slide-qr',
    'obs-qr-slide-brand',
    'obs-qr-slide-menu',
    'obs-qr-slide-eco',
    'obs-qr-slide-how',
    'obs-qr-custom-css',
    ...pulsePackStreamQrItems().map((it) => `obs-qr-pack-${it.id}`),
  ] as const
  for (const id of QR_IDS) {
    const el = document.getElementById(id)
    el?.addEventListener('change', () => void syncQrFromForm())
    el?.addEventListener('input', () => {
      window.clearTimeout((el as HTMLElement & { _t?: number })._t)
      ;(el as HTMLElement & { _t?: number })._t = window.setTimeout(
        () => void syncQrFromForm(),
        400,
      )
    })
  }

  document.querySelectorAll<HTMLButtonElement>('[data-slide-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-slide-edit')
      if (key) openSlideEditor(key)
    })
  })

  document
    .getElementById('btn-obs-qr-slide-save')
    ?.addEventListener('click', () => {
      void saveSlideHtmlFromEditor()
    })

  document
    .getElementById('btn-obs-qr-slide-reset')
    ?.addEventListener('click', () => {
      void resetSlideHtml()
    })

  document
    .getElementById('btn-obs-qr-slide-close')
    ?.addEventListener('click', () => closeSlideEditor())

}
