/**
 * Direct Lovense Web Bluetooth for desktop browsers.
 * ASCII UART (same protocol as Lovense BLE UART toys).
 *
 * Web Bluetooth only exposes services listed at requestDevice time.
 * Buttplug recommends gen1 + gen2 + 32 gen‑3 variants (34 total).
 * @see https://buttplug.io/stpihkal/protocols/lovense/
 */

import { agentDbg } from '../../debugAgentLog'
import {
  blePickerOptions,
  buildInfo,
  extractMacAddress,
  mapBleError,
  sleep,
  stripMacFromName,
  stableDeviceId,
  webBluetoothShellBlocked,
  webBluetoothSupported,
  webBluetoothUnavailableMessage,
  withTimeout,
  type BleConnectHooks,
  type Bound,
  type WebBleToyInfo,
} from './bleEnv'
import {
  loadRememberedToys,
  dedupeRemembered,
  loadRememberedNames,
  clearRemembered,
  rememberedKey,
  rememberedKeyLegacy,
} from './bleRemembered'
import {
  uartBuildCmds,
  uartFindPair,
  uartHandleRxEvent,
  uartProbeToy,
  uartWriteCmds,
  type BleUartHooks,
} from './bleUart'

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

export class LovenseWebBluetooth {
  static readonly rememberedKey = rememberedKey
  static readonly rememberedKeyLegacy = rememberedKeyLegacy
  static loadRememberedToys = loadRememberedToys
  static dedupeRemembered = dedupeRemembered
  static loadRememberedNames = loadRememberedNames
  static clearRemembered = clearRemembered

  private bounds = new Map<string, Bound>()
  private onLost: (() => void) | null = null
  /** Called when probe replies update battery/type/etc. */
  private onInfo: (() => void) | null = null
  /** Suppress onLost for an id while that id's attach is in flight (not global). */
  private attachingIds = new Set<string>()
  /**
   * Windows often keeps OS “Connected” after GATT dies, and Chrome sometimes
   * never fires gattserverdisconnected until the next write. Poll so the app
   * inventory matches the real browser link.
   */
  private linkWatch: ReturnType<typeof setInterval> | null = null
  /** In-flight silent reconnect — boot + tab-focus must join, not run a second pass. */
  private reconnectInflight: Promise<{
    permitted: number
    linked: number
    names: string[]
    permittedNames: string[]
  }> | null = null
  /** Last known UART service UUID per Chrome device id (speeds reload). */
  private rememberedService = new Map<string, string>()
  /** Bumped by disconnect so an in-flight reconnect cannot reseat toys. */
  private linkGen = 0
  /** Live advertisement AbortControllers — must die on refresh or Chrome spins. */
  private adStops = new Set<() => void>()
  /** Devices mid-GATT attach (not in bounds yet) so unload can still drop them. */
  private attachingDevices = new Map<string, BluetoothDevice>()
  private unloadBound = false
  /** One GATT attach at a time — parallel connect failed Lush on Windows. */
  private attachMutex: Promise<void> = Promise.resolve()
  private recoveryTimer: ReturnType<typeof setTimeout> | null = null
  private recoveryUntil = 0

  constructor() {
    this.bindPageUnload()
  }

  get reconnecting(): boolean {
    return this.reconnectInflight != null || this.recoveryUntil > Date.now()
  }

  get linked(): boolean {
    for (const b of this.bounds.values()) {
      if (b.server.connected && b.tx) return true
    }
    return false
  }

  get count(): number {
    let n = 0
    for (const b of this.bounds.values()) {
      if (b.server.connected && b.tx) n++
    }
    return n
  }

  /** First linked toy (legacy). Prefer `allInfo`. */
  get info(): WebBleToyInfo | null {
    return this.allInfo()[0] || null
  }

  allInfo(): WebBleToyInfo[] {
    this.sweepDeadLinks()
    const out: WebBleToyInfo[] = []
    for (const b of this.bounds.values()) {
      out.push({
        ...b.info,
        connected: Boolean(b.server.connected),
      })
    }
    return out
  }

  setOnLost(cb: (() => void) | null) {
    this.onLost = cb
  }

  setOnInfo(cb: (() => void) | null) {
    this.onInfo = cb
  }

  private emitInfo() {
    this.onInfo?.()
  }

  private ensureLinkWatch() {
    if (this.linkWatch != null) return
    this.linkWatch = setInterval(() => {
      if (!this.bounds.size) {
        this.clearLinkWatch()
        return
      }
      this.sweepDeadLinks()
    }, 2_500)
  }

  private clearLinkWatch() {
    if (this.linkWatch == null) return
    clearInterval(this.linkWatch)
    this.linkWatch = null
  }

  /** Drop bounds whose GATT already reports disconnected. */
  private sweepDeadLinks() {
    const dead: string[] = []
    for (const [id, b] of this.bounds) {
      if (this.attachingIds.has(id)) continue
      let up = false
      try {
        up = Boolean(b.server.connected)
      } catch {
        up = false
      }
      if (!up) dead.push(id)
    }
    for (const id of dead) this.dropBound(id)
  }

  private dropBound(id: string) {
    const b = this.bounds.get(id)
    if (!b) return
    try {
      b.device.removeEventListener('gattserverdisconnected', b.onLost)
    } catch {
      /* ignore */
    }
    if (b.rx) {
      try {
        b.rx.removeEventListener('characteristicvaluechanged', b.onRx)
      } catch {
        /* ignore */
      }
      try {
        void b.rx.stopNotifications()
      } catch {
        /* ignore */
      }
    }
    this.bounds.delete(id)
    if (!this.bounds.size) this.clearLinkWatch()
    if (!this.attachingIds.has(id)) this.onLost?.()
  }

  /**
   * Open the browser BLE chooser, then bind GATT.
   * Prefer openPickerFromUserGesture from a click for max gesture fidelity.
   */
  async connectFromPicker(hooks?: BleConnectHooks): Promise<WebBleToyInfo> {
    if (!webBluetoothSupported()) {
      throw new Error(webBluetoothUnavailableMessage())
    }
    const pick = this.openPickerFromUserGesture()
    try {
      const device = await pick
      hooks?.onPicked?.(device.name || 'Toy')
      return await this.attach(device)
    } catch (e) {
      throw mapBleError(e, 'Link failed')
    }
  }

  /**
   * Start requestDevice synchronously from a user click (returns its Promise).
   * Do not await anything before calling this from the click stack.
   */
  openPickerFromUserGesture(): Promise<BluetoothDevice> {
    const shellBlock = webBluetoothShellBlocked()
    if (shellBlock) {
      return Promise.reject(new Error(shellBlock))
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.bluetooth ||
      typeof navigator.bluetooth.requestDevice !== 'function'
    ) {
      return Promise.reject(new Error(webBluetoothUnavailableMessage()))
    }
    const bluetooth = navigator.bluetooth
    let req: Promise<BluetoothDevice>
    try {
      req = bluetooth.requestDevice(blePickerOptions())
    } catch (syncErr) {
      return Promise.reject(mapBleError(syncErr, 'Device selection failed'))
    }
    return req.catch((e) => {
      throw mapBleError(e, 'No device selected')
    })
  }

  /** GATT-bind a device already chosen via Web Bluetooth picker (keeps other toys). */
  async attachChosenDevice(
    device: BluetoothDevice,
    hooks?: BleConnectHooks,
  ): Promise<WebBleToyInfo> {
    hooks?.onPicked?.(device.name || 'Toy')
    try {
      return await this.attach(device)
    } catch (e) {
      throw mapBleError(e, 'Link failed')
    }
  }

  /**
   * Start scanning without awaiting watchAdvertisements() — that promise can
   * sit for seconds on Windows after ads are already arriving. Do not abort
   * sibling watches until every toy has advertised (Chrome shares one scanner).
   */
  private beginAdvertisementWatch(device: BluetoothDevice): {
    t0: number
    seen: Promise<void>
    gotAd: () => boolean
    stop: () => void
  } | null {
    if (device.gatt?.connected) return null
    if (typeof device.watchAdvertisements !== 'function') {
      // #region agent log
      agentDbg('F', 'webBluetooth.ts:waitForAdvertisement', 'no watchAdvertisements', {
        name: device.name || '',
      })
      // #endregion
      return null
    }
    const t0 = Date.now()
    const abort = new AbortController()
    let gotAd = false
    const seen = new Promise<void>((resolve) => {
      const onAd = () => {
        if (gotAd) return
        gotAd = true
        device.removeEventListener('advertisementreceived', onAd)
        // #region agent log
        agentDbg('F', 'webBluetooth.ts:waitForAdvertisement', 'ad event', {
          name: device.name || '',
          ms: Date.now() - t0,
        })
        // #endregion
        resolve()
      }
      device.addEventListener('advertisementreceived', onAd)
      abort.signal.addEventListener('abort', () => {
        device.removeEventListener('advertisementreceived', onAd)
        resolve()
      })
    })
    void device.watchAdvertisements({ signal: abort.signal }).catch((e) => {
      // #region agent log
      agentDbg('F', 'webBluetooth.ts:waitForAdvertisement', 'watch fail', {
        name: device.name || '',
        err: e instanceof Error ? e.message : String(e),
        ms: Date.now() - t0,
      })
      // #endregion
    })
    const stop = () => {
      this.adStops.delete(stop)
      try {
        abort.abort()
      } catch {
        /* ignore */
      }
    }
    this.adStops.add(stop)
    return {
      t0,
      seen,
      gotAd: () => gotAd,
      stop,
    }
  }

  private isBoundLive(device: BluetoothDevice): boolean {
    const b = this.bounds.get(stableDeviceId(device))
    try {
      return Boolean(b?.server.connected && b.tx)
    } catch {
      return false
    }
  }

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

  private async tryReconnectKnownInner(opts?: {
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
      w: NonNullable<ReturnType<LovenseWebBluetooth['beginAdvertisementWatch']>>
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

  private startBackgroundRecovery(
    devices: BluetoothDevice[],
    gen: number,
    watches: {
      d: BluetoothDevice
      w: NonNullable<ReturnType<LovenseWebBluetooth['beginAdvertisementWatch']>>
    }[] = [],
  ) {
    this.clearBackgroundRecovery(false)
    this.recoveryUntil = Date.now() + 90_000
    let pass = 0
    const stopWatches = () => {
      for (const { w } of watches) w.stop()
    }
    const tick = async () => {
      if (gen !== this.linkGen) {
        stopWatches()
        this.clearBackgroundRecovery()
        return
      }
      const missing = devices.filter((d) => !this.isBoundLive(d))
      if (!missing.length || Date.now() > this.recoveryUntil) {
        stopWatches()
        this.clearBackgroundRecovery()
        this.emitInfo()
        return
      }
      const advertised = missing.filter((d) =>
        watches.some((row) => row.d === d && row.w.gotAd()),
      )
      const target = advertised[0] || missing[0]!
      pass += 1
      try {
        await this.attach(target, {
          quick: true,
          recover: pass <= 3,
        })
      } catch {
        /* still out — next tick */
      }
      this.emitInfo()
      this.recoveryTimer = setTimeout(() => void tick(), advertised.length ? 200 : 800)
    }
    this.recoveryTimer = setTimeout(() => void tick(), 50)
  }

  private clearBackgroundRecovery(resetUntil = true) {
    if (this.recoveryTimer != null) {
      clearTimeout(this.recoveryTimer)
      this.recoveryTimer = null
    }
    if (resetUntil) this.recoveryUntil = 0
  }

  private persistRemembered() {
    try {
      const live = this.allInfo().map((t) => {
        const mac = (t.mac || extractMacAddress(t.name) || '').toUpperCase()
        const tag = mac
          ? mac.replace(/[^0-9A-F]/gi, '').slice(-4).toUpperCase()
          : ''
        const service = t.id ? this.rememberedService.get(t.id) : ''
        return {
          name: stripMacFromName(t.name).replace(/^LVS-/i, '') || t.name,
          mac,
          tag,
          id: t.id || '',
          ...(service ? { service } : {}),
        }
      })
      if (!live.length) return
      const prev = loadRememberedToys()
      const cleaned = dedupeRemembered([...live, ...prev])
      localStorage.setItem(
        rememberedKey,
        JSON.stringify(cleaned.slice(0, 12)),
      )
      for (const key of rememberedKeyLegacy) {
        try {
          localStorage.removeItem(key)
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* ignore */
    }
  }


  private async attach(
    device: BluetoothDevice,
    opts?: { forceFresh?: boolean; quick?: boolean; recover?: boolean },
  ): Promise<WebBleToyInfo> {
    const id = stableDeviceId(device)
    this.attachingIds.add(id)
    this.attachingDevices.set(id, device)
    const recover = Boolean(opts?.recover)
    const gen = this.linkGen
    try {
      // Replace only the same device; keep other linked toys
      if (this.bounds.has(id)) {
        await this.disconnectOne(id, true)
      }

      const gatt = device.gatt
      if (!gatt) throw new Error('No GATT on this device')

      // After a page refresh Chrome may still report gatt.connected with a
      // dead document session — characteristics then fail. Only reseat if up.
      if (gatt.connected) {
        try {
          gatt.disconnect()
        } catch {
          /* ignore */
        }
        await sleep(recover ? 20 : opts?.quick ? 250 : 160)
      }

      let server: BluetoothRemoteGATTServer | null = null
      let lastErr: unknown = null
      const attempts = recover ? 1 : opts?.quick ? 2 : 3
      const connectMs = recover ? 1_400 : opts?.quick ? 8_000 : 18_000
      for (let attempt = 0; attempt < attempts; attempt++) {
        if (gen !== this.linkGen) throw new Error('Reconnect cancelled')
        if (attempt) await sleep(recover ? 80 : 400 * attempt)
        try {
          server = await withTimeout(gatt.connect(), connectMs, 'Link timed out')
          break
        } catch (e) {
          lastErr = e
          try {
            if (gatt.connected) gatt.disconnect()
          } catch {
            /* ignore */
          }
        }
      }
      if (!server) throw lastErr || new Error('Link failed')
      if (gen !== this.linkGen) {
        try {
          server.disconnect()
        } catch {
          /* ignore */
        }
        throw new Error('Reconnect cancelled')
      }

      if (!recover) await sleep(opts?.quick ? 80 : 120)

      const preferService = this.rememberedService.get(id)
      let pair: {
        tx: BluetoothRemoteGATTCharacteristic
        rx: BluetoothRemoteGATTCharacteristic | null
      } | null = null
      const pairTries = recover ? 1 : opts?.quick ? 2 : 6
      for (let attempt = 0; attempt < pairTries; attempt++) {
        if (gen !== this.linkGen) throw new Error('Reconnect cancelled')
        if (attempt) await sleep(recover ? 80 : 150 * attempt)
        if (!server.connected) {
          try {
            server = await withTimeout(
              gatt.connect(),
              recover ? 2_000 : opts?.quick ? 2_500 : 8_000,
              'Link timed out',
            )
          } catch {
            /* retry find next loop */
          }
        }
        pair = await this.findPair(server, preferService, {
          quick: Boolean(opts?.quick || recover),
          recover,
        })
        if (pair) break
      }
      if (!pair) {
        try {
          server.disconnect()
        } catch {
          /* ignore */
        }
        throw new Error(`No write characteristic on ${device.name || 'device'}`)
      }

      const serviceUuid = pair.tx.service?.uuid
      if (serviceUuid) this.rememberedService.set(id, serviceUuid.toLowerCase())

      const info = buildInfo(id, device.name || 'Toy')
      const onLost = () => this.dropBound(id)
      const bound: Bound = {
        device,
        server,
        tx: pair.tx,
        rx: pair.rx,
        info,
        onLost,
        onRx: () => {},
        rxBuf: '',
      }
      bound.onRx = (ev: Event) => this.handleRxEvent(id, ev)
      device.removeEventListener('gattserverdisconnected', onLost)
      device.addEventListener('gattserverdisconnected', onLost)
      this.bounds.set(id, bound)

      if (pair.rx) {
        try {
          pair.rx.addEventListener('characteristicvaluechanged', bound.onRx)
          const notify = withTimeout(
            pair.rx.startNotifications(),
            recover ? 400 : 3_000,
            'Notify start timed out',
          )
          if (recover) void notify.catch(() => {})
          else await notify
        } catch {
          /* some firmwares still answer without notify; probes may no-op */
        }
      }

      if (recover) void this.probeToy(id, 0)
      else void this.probeToy(id)
      this.persistRemembered()
      this.ensureLinkWatch()
      this.emitInfo()
      return { ...info, connected: true }
    } finally {
      this.attachingIds.delete(id)
      this.attachingDevices.delete(id)
    }
  }

  private targets(toyIds?: string[]): Bound[] {
    if (toyIds?.length) {
      return toyIds
        .map((id) => this.bounds.get(id))
        .filter((b): b is Bound => Boolean(b?.server.connected && b.tx))
    }
    return [...this.bounds.values()].filter(
      (b) => b.server.connected && b.tx,
    )
  }

  private evictUnresponsive(b: Bound) {
    try {
      if (b.server.connected) b.server.disconnect()
    } catch {
      /* ignore */
    }
    this.dropBound(b.info.id)
  }

  async drive(
    vibe01: number,
    opts?: {
      rotate01?: number
      thrust01?: number
      air01?: number
      toyIds?: string[]
      motors?: number[]
      motorLevels?: number[]
    },
  ) {
    const targets = this.targets(opts?.toyIds)
    if (!targets.length) {
      throw new Error('Not connected')
    }
    const cmds = this.buildCmds(vibe01, opts)
    await Promise.all(
      targets.map(async (b) => {
        try {
          await this.writeCmds(b.tx, cmds)
        } catch {
          this.evictUnresponsive(b)
        }
      }),
    )
    if (![...this.bounds.values()].some((b) => b.server.connected && b.tx)) {
      throw new Error('Not connected')
    }
  }

  async stop(toyIds?: string[]) {
    const targets = this.targets(toyIds)
    if (!targets.length) return
    const cmds = [
      'Vibrate:0;',
      'Vibrate1:0;',
      'Vibrate2:0;',
      'Vibrate3:0;',
      'Rotate:0;',
      'Thrusting:0;',
    ]
    await Promise.all(
      targets.map(async (b) => {
        try {
          await this.writeCmds(b.tx, cmds, 1_200)
        } catch {
          this.evictUnresponsive(b)
        }
      }),
    )
  }

  async disconnectOne(id: string, silent = false) {
    const b = this.bounds.get(id)
    if (!b) return
    // Tear down listeners / map first so a hung GATT write cannot block recovery.
    this.bounds.delete(id)
    try {
      b.device.removeEventListener('gattserverdisconnected', b.onLost)
    } catch {
      /* ignore */
    }
    if (b.rx) {
      try {
        b.rx.removeEventListener('characteristicvaluechanged', b.onRx)
      } catch {
        /* ignore */
      }
    }
    // Best-effort stop + notify teardown — never wait long on a dead radio.
    const courtesy = async () => {
      try {
        if (b.server.connected && b.tx) {
          await this.writeCmds(b.tx, ['Vibrate:0;'], 800)
        }
      } catch {
        /* ignore */
      }
      if (b.rx) {
        try {
          await withTimeout(
            b.rx.stopNotifications(),
            800,
            'stopNotifications timed out',
          )
        } catch {
          /* ignore */
        }
      }
      try {
        if (b.server.connected) b.server.disconnect()
      } catch {
        /* ignore */
      }
    }
    await courtesy()
    if (!silent) this.onLost?.()
  }

  async disconnect(silent = false) {
    this.linkGen++
    const ids = [...this.bounds.keys()]
    await Promise.allSettled(ids.map((id) => this.disconnectOne(id, true)))
    this.disconnectSync()
    if (!silent) this.onLost?.()
  }

  /**
   * Chrome on Windows can spin the tab spinner forever on refresh if GATT
   * or watchAdvertisements is still live. Drop radios synchronously — no
   * courtesy writes — so navigation can finish.
   */
  disconnectSync() {
    this.linkGen++
    this.reconnectInflight = null
    this.clearBackgroundRecovery()
    for (const stop of [...this.adStops]) {
      try {
        stop()
      } catch {
        /* ignore */
      }
    }
    this.adStops.clear()
    this.clearLinkWatch()
    for (const device of this.attachingDevices.values()) {
      try {
        device.gatt?.disconnect()
      } catch {
        /* ignore */
      }
    }
    this.attachingDevices.clear()
    this.attachingIds.clear()
    const rows = [...this.bounds.values()]
    this.bounds.clear()
    for (const b of rows) {
      try {
        b.device.removeEventListener('gattserverdisconnected', b.onLost)
      } catch {
        /* ignore */
      }
      if (b.rx) {
        try {
          b.rx.removeEventListener('characteristicvaluechanged', b.onRx)
        } catch {
          /* ignore */
        }
      }
      try {
        if (b.server.connected) b.server.disconnect()
      } catch {
        /* ignore */
      }
      try {
        if (b.device.gatt?.connected) b.device.gatt.disconnect()
      } catch {
        /* ignore */
      }
    }
  }


  private handleRxEvent(id: string, ev: Event) {
    uartHandleRxEvent(this.uartHooks(), id, ev)
  }

  private async probeToy(id: string, delayMs = 400) {
    await uartProbeToy(this.uartHooks(), id, delayMs)
  }

  private async findPair(
    server: BluetoothRemoteGATTServer,
    preferUuid?: string,
    opts?: { quick?: boolean; recover?: boolean },
  ) {
    return uartFindPair(server, preferUuid, opts)
  }

  private async writeCmds(
    tx: BluetoothRemoteGATTCharacteristic,
    cmds: string[],
    timeoutMs = 2_000,
  ) {
    await uartWriteCmds(tx, cmds, timeoutMs)
  }

  private buildCmds(
    vibe01: number,
    opts?: {
      rotate01?: number
      thrust01?: number
      air01?: number
      toyIds?: string[]
      motors?: number[]
      motorLevels?: number[]
    },
  ) {
    return uartBuildCmds(vibe01, opts)
  }

  private uartHooks(): BleUartHooks {
    return {
      bounds: this.bounds,
      persistRemembered: () => this.persistRemembered(),
      emitInfo: () => this.emitInfo(),
    }
  }

  private bindPageUnload() {
    if (this.unloadBound || typeof window === 'undefined') return
    this.unloadBound = true
    const tearDown = () => this.disconnectSync()
    // Capture so Chrome can finish navigation before GATT/ad-watch stall the tab spinner.
    window.addEventListener('pagehide', tearDown, { capture: true })
    window.addEventListener('beforeunload', tearDown, { capture: true })
    document.addEventListener('freeze', tearDown)
  }
}
