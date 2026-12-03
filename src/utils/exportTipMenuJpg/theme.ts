import type { MenuExportOrientation } from './types'

export const SCALE = 2
export const GRID_GAP = 12
export const PAD_TOP = 48
/** Absolute intensity scale for pattern bars (matches live menu 0–8). */
export const VIZ_MAX = 8

export const C = {
  paper: '#050d18',
  ink: '#e8f4ff',
  soft: '#9bb8d4',
  muted: 'rgba(232, 244, 255, 0.52)',
  ember: '#00c8ff',
  emberSoft: 'rgba(0, 200, 255, 0.16)',
  emberSoftFeatured: 'rgba(0, 200, 255, 0.32)',
  gold: '#5ce1ff',
  line: 'rgba(0, 200, 255, 0.14)',
  lineFeatured: 'rgba(92, 225, 255, 0.55)',
  card: 'rgba(10, 28, 52, 0.82)',
  cardAlt: 'rgba(14, 36, 64, 0.88)',
  cardFeatured: 'rgba(18, 48, 82, 0.96)',
  cardFeaturedAlt: 'rgba(22, 56, 96, 0.98)',
  panel: 'rgba(8, 22, 44, 0.78)',
} as const

export const FONT_DISPLAY =
  '"Avenir Next", "Segoe UI", Candara, system-ui, sans-serif'
export const FONT_SANS =
  '"Avenir Next", "Segoe UI", Candara, system-ui, sans-serif'

export type OrientPreset = {
  id: MenuExportOrientation
  w: number
  targetH: number
  padX: number
  minCols: number
  maxCols: number
  minCardW: number
  minCardH: number
  cardAspect: number
}

export const PRESETS: Record<MenuExportOrientation, OrientPreset> = {
  landscape: {
    id: 'landscape',
    w: 1920,
    targetH: 1080,
    padX: 48,
    minCols: 3,
    maxCols: 7,
    minCardW: 180,
    minCardH: 190,
    cardAspect: 0.62,
  },
  portrait: {
    id: 'portrait',
    w: 1080,
    targetH: 1920,
    padX: 36,
    minCols: 2,
    maxCols: 3,
    minCardW: 200,
    minCardH: 175,
    cardAspect: 0.7,
  },
}