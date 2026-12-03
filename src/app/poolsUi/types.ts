import type { Saved } from '../../state/settings'

export type PoolToyOption = {
  id: string
  name: string
  toyType?: string
  connected?: boolean
}

export type PoolPatternOption = {
  id: string
  name: string
}

export type PoolsUiContext = {
  $: <T extends HTMLElement>(id: string) => T
  getState: () => Saved
  setState: (next: Saved) => void
  readForm: () => Saved
  save: (next: Saved) => void
  isWatching: () => boolean
  restartWatch: () => void
  getToys: () => PoolToyOption[]
  getPatterns: () => PoolPatternOption[]
}