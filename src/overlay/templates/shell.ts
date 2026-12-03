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
export const TEMPLATE_SHELL =  `.alert.theme-custom {
  padding: 0;
  border: none;
  background: transparent;
  box-shadow: none;
  max-width: min(32rem, 92vw);
}`
