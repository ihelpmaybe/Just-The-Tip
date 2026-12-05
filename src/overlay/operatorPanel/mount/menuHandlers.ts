import {
  OVERLAY_MENU_LAYOUTS,
  defaultOverlayMenuStyle,
  normalizeOverlayMenuStyle,
  type OverlayMenuLayout,
  type OverlayMenuStyle,
} from '../../menuStyle'
import {
  overlayMenuBrowserUrl,
  pushOverlayMenuStyle,
  pushOverlayLadder,
} from '../../publish'
import { slimOverlayLadder } from '../../stage'
import type { MenuPreviewHandle } from '../../menuPreview'
import type { StreamTipAlertHost } from '../types'

export type MenuHandlers = {
  readMenuStyle: () => OverlayMenuStyle
  writeMenuForm: (s: OverlayMenuStyle) => void
  saveMenuStyle: () => Promise<boolean>
  refreshMenuPreview: () => void
  liveMenuRows: () => ReturnType<typeof slimOverlayLadder>
}

/**
 * Tip-menu overlay form helpers for the stream tip alert panel.
 */
export function createMenuHandlers(deps: {
  host: StreamTipAlertHost
  $: StreamTipAlertHost['el']
  menuPreview: MenuPreviewHandle | null
  menuThumbs: Map<string, MenuPreviewHandle>
}): MenuHandlers {
  const { host, $, menuPreview, menuThumbs } = deps

  function liveMenuRows() {
    return slimOverlayLadder(host.getMenuOffers(), { featuredFirst: true })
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
    document
      .querySelectorAll<HTMLButtonElement>('[data-menu-layout]')
      .forEach((btn) => {
        const id = btn.getAttribute('data-menu-layout')
        const on = id === s.layout
        btn.classList.toggle('is-active', on)
        btn.setAttribute('aria-pressed', on ? 'true' : 'false')
      })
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
    $<HTMLInputElement>('obs-menu-featured-first').checked =
      s.featuredFirst !== false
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

  return {
    readMenuStyle,
    writeMenuForm,
    saveMenuStyle,
    refreshMenuPreview,
    liveMenuRows,
  }
}
