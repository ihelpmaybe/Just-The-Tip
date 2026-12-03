export const FORM_IDS = [
  'obs-position',
  'obs-theme',
  'obs-size',
  'obs-hold',
  'obs-eyebrow',
  'obs-brand',
  'obs-wallet-min',
  'obs-pool-min',
  'obs-show-pattern',
  'obs-show-pool-alerts',
  'obs-show-pool-label',
  'obs-show-dry',
  'obs-show-status',
  'obs-show-eco',
  'obs-custom-html',
  'obs-custom-css',
] as const

export type LookMode = 'builtin' | 'template'