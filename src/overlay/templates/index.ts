/**
 * Ready-made custom window packs for stream tip alerts.
 * Tokens: {{title}} {{subtitle}} {{eyebrow}} {{brand}} {{amount}} {{symbol}} {{source}}
 */
import type { OverlayPosition, OverlaySize } from '../style'

export type OverlayTemplate = {
  id: string
  name: string
  blurb: string
  position?: OverlayPosition
  size?: OverlaySize
  html: string
  css: string
}
import { OVERLAY_TEMPLATES_A } from './packsA'
import { OVERLAY_TEMPLATES_B } from './packsB'

export const OVERLAY_TEMPLATES: OverlayTemplate[] = [
  ...OVERLAY_TEMPLATES_A,
  ...OVERLAY_TEMPLATES_B,
]

export function getOverlayTemplate(id: string): OverlayTemplate | undefined {
  return OVERLAY_TEMPLATES.find((t) => t.id === id)
}

/** Default “Load sample” pack (rose window). */
export const SAMPLE_CUSTOM_HTML = OVERLAY_TEMPLATES[0]!.html
export const SAMPLE_CUSTOM_CSS = OVERLAY_TEMPLATES[0]!.css
