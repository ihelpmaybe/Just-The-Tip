/**
 * Lovense Web Bluetooth — reconnect entry on top of the GATT core.
 */
import { agentDbg } from '../../debugAgentLog'
import { webBluetoothSupported } from './bleEnv'
import { loadRememberedToys } from './bleRemembered'
import { LovenseWebBluetoothCore } from './lovenseWebBluetoothCore'

export type { WebBleToyInfo, BleConnectHooks } from './bleEnv'
export {
  blePickerOptions,
  extractMacAddress,
  isBlePickerCancel,
  webBluetoothShellBlocked,
  webBluetoothSupported,
  webBluetoothUnavailableMessage,
  BLE_PERSIST_FLAG_URL,
  bleSilentReconnectSupported,
} from './bleEnv'

export class LovenseWebBluetooth extends LovenseWebBluetoothCore {
  static readonly rememberedKey = LovenseWebBluetoothCore.rememberedKey
  static readonly rememberedKeyLegacy = LovenseWebBluetoothCore.rememberedKeyLegacy
  static loadRememberedToys = LovenseWebBluetoothCore.loadRememberedToys
  static dedupeRemembered = LovenseWebBluetoothCore.dedupeRemembered
  static loadRememberedNames = LovenseWebBluetoothCore.loadRememberedNames
  static clearRemembered = LovenseWebBluetoothCore.clearRemembered

  async tryReconnectKnown(opts?: {
    waitForAds?: boolean
  }): Promise<{
    permitted: number
    linked: number
    names: string[]
    permittedNames: string[]
  }> {
    if (this.reconnectInflight) {
      // #region agent log
      agentDbg('G', 'webBluetooth.ts:tryReconnectKnown', 'join inflight', {
        waitForAds: opts?.waitForAds,
      })
      // #endregion
      return this.reconnectInflight
    }
    this.reconnectInflight = this.tryReconnectKnownInner(opts).finally(() => {
      this.reconnectInflight = null
    })
    return this.reconnectInflight
  }

  protected async tryReconnectKnownInner(opts?: {
    waitForAds?: boolean
  }): Promise<{
    permitted: number
    linked: number
    names: string[]
    permittedNames: string[]
  }> {
    const empty = {
      permitted: 0,
      linked: 0,
      names: [] as string[],
      permittedNames: [] as string[],
    }
    if (!webBluetoothSupported()) return empty
    const bluetooth = navigator.bluetooth as Bluetooth & {
      getDevices?: () => Promise<BluetoothDevice[]>
    }
    if (!bluetooth.getDevices) {
      // #region agent log
      agentDbg('A', 'webBluetooth.ts:tryReconnectKnownInner', 'getDevices missing')
      // #endregion
      return empty
    }
    let known: BluetoothDevice[] = []
    try {
      known = await bluetooth.getDevices()
    } catch {
      return empty
    }
    const permittedNames = known
      .map((d) => d.name || 'Toy')
      .filter(Boolean)
    // #region agent log
    agentDbg('A', 'webBluetooth.ts:tryReconnectKnownInner', 'getDevices result', {
      waitForAds: opts?.waitForAds,
      permitted: known.length,
      names: permittedNames,
      gattUp: known.map((d) => ({
        name: d.name || '',
        gatt: Boolean(d.gatt?.connected),
        id: d.id?.slice(0, 8),
      })),
    })
    // #endregion
    if (!known.length) return { ...empty, permittedNames }

    for (const row of loadRememberedToys()) {
      if (row.id && row.service) this.rememberedService.set(row.id, row.service)
    }

    const score = (d: BluetoothDevice) => {
      const n = (d.name || '').toUpperCase()
      if (n.includes('LVS') || n.includes('NORA') || n.includes('LOVE')) return 3
      if (n) return 1
      return 0
    }
    const ordered = [...known].sort((a, b) => score(b) - score(a))
    const gen = this.linkGen

    const attachOne = async (d: BluetoothDevice) => {
      if (this.isBoundLive(d) || gen !== this.linkGen) return
      const prev = this.attachMutex
      let release!: () => void
      this.attachMutex = new Promise<void>((r) => {
        release = r
      })
      await prev
      try {
        if (this.isBoundLive(d) || gen !== this.linkGen) return
        const t0 = Date.now()
        try {
          await this.attach(d, {
            forceFresh: Boolean(d.gatt?.connected),
            quick: true,
            recover: true,
          })
          // #region agent log
          agentDbg('B', 'webBluetooth.ts:attachOne', 'attach ok', {
            name: d.name || '',
            id: d.id?.slice(0, 8),
            ms: Date.now() - t0,
          })
          // #endregion
        } catch (e) {
          // #region agent log
          agentDbg('B', 'webBluetooth.ts:attachOne', 'attach fail', {
            name: d.name || '',
            id: d.id?.slice(0, 8),
            err: e instanceof Error ? e.message : String(e),
            ms: Date.now() - t0,
          })
          // #endregion
        }
      } finally {
        release()
      }
    }

    // Ads stay live into background recovery. Do not wait on them here.
    const watches: {
      d: BluetoothDevice
      w: NonNullable<ReturnType<LovenseWebBluetoothCore['beginAdvertisementWatch']>>
    }[] = []
    if (opts?.waitForAds !== false && gen === this.linkGen) {
      for (const d of ordered) {
        if (this.isBoundLive(d) || d.gatt?.connected) continue
        const w = this.beginAdvertisementWatch(d)
        if (w) watches.push({ d, w })
      }
    }

    // One fail-fast pass. First live toy returns; the rest recover off-thread.
    // #region agent log
    agentDbg('G', 'webBluetooth.ts:tryReconnectKnownInner', 'attach batch', {
      mode: 'first-live-then-background',
      n: ordered.filter((d) => !this.isBoundLive(d)).length,
    })
    // #endregion
    for (const d of ordered) {
      if (gen !== this.linkGen) break
      await attachOne(d)
      if (this.linked) break
    }

    const stillMissing = ordered.filter((d) => !this.isBoundLive(d))
    if (stillMissing.length && gen === this.linkGen) {
      this.startBackgroundRecovery(stillMissing, gen, watches)
    } else {
      for (const { w } of watches) w.stop()
    }

    const names = this.allInfo()
      .filter((t) => t.connected !== false)
      .map((t) => t.name)
      .filter(Boolean)
    return {
      permitted: known.length,
      linked: names.length,
      names,
      permittedNames,
    }
  }

}
