import type { DeviceToy as SharedDeviceToy } from '@pulsefans/domain/types/device'

  /**
   * - bluetooth - Web Bluetooth
   * - intiface - Buttplug / Intiface Central
   * - lovense - Lovense Connect LAN
   * - emu - legacy settings only (disabled)
   */
export type DeviceBackend =
  | 'bluetooth'
  | 'emu'
  | 'intiface'
  | 'lovense'
  | 'lovense-remote'

/** Optional Lovense Connect / Remote LAN bridge (or legacy emu id) */
export function isLovenseBridgeBackend(b: DeviceBackend): boolean {
  return b === 'emu' || b === 'lovense' || b === 'lovense-remote'
}

export function isBluetoothBackend(b: DeviceBackend): boolean {
  return b === 'bluetooth'
}

/** UI-facing toy inventory (Lovense full row, or simplified for other backends). */
export type DeviceToy = SharedDeviceToy

export type DeviceStatus = {
  backend: DeviceBackend
  connected: boolean
  /** Short names for pills / status */
  devices: string[]
  /** Full inventory for Linked toys panel */
  toys: DeviceToy[]
  /** Lovense Connect base URL when linked */
  endpoint?: string
  message: string
}
