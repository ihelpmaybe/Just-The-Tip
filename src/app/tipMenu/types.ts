import type { DeviceToy } from '../../device/controller'
import type { Saved } from '../../state/settings'
import { saveSettings } from '../../state/settings'
import type { PatternId } from '../../utils/patterns'
import type { CapabilitySource } from '../../utils/patternFit'

export type TipMenuStudioCtx = {
  $: <T extends HTMLElement>(id: string) => T
  getState: () => Saved
  readForm: () => Saved
  saveSettings: typeof saveSettings
  getDeviceToys: () => DeviceToy[]
  resolvedFilterToyIds: (menuToys: DeviceToy[]) => string[]
  menuFitToys: () => CapabilitySource[] | null
  tokenLabelForAddress: (address: string) => string
  getTokenLabelFieldValue: () => string
  showError: (msg: string) => void
  /** Jump to Home so the operator can add a tip wallet. */
  goHome: () => void
  paintSession: () => void
  runPatternTest: (
    intensity: number,
    durationMs: number,
    pattern: PatternId,
    label: string,
    toyId?: string,
  ) => Promise<void>
  scheduleStreamMenuPush: () => void
  applyDeviceSettings: () => void
}

