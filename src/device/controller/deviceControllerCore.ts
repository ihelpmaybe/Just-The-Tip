import { ButtplugClient } from 'buttplug'
import {
  LovenseConnectClient,
  isEmptyLovenseLocalIp,
  type LovenseToy,
} from '../lovense'
import { LovenseWebBluetooth } from '../webBluetooth'
import { agentDbg } from '../../debugAgentLog'
import {
  getPattern,
  patternNeeds,
  combineMotorMasks,
  type PatternId,
} from '../../utils/patterns'
import { patternFitsToy } from '../../utils/patternFit'
import {
  applyToyIdentity,
  type ToyIdentityOverride,
} from '../../utils/toyIdentity'
import { isLovenseLocalEmuBase } from '../fullScopeCheck'

import {
  driveAxisForPattern,
  lovenseToDeviceToys,
} from './helpers'
import { deviceHasAnyOutput, intifaceDeviceToys } from './intiface'
import type { PlaySession } from './playSession'
import type { DeviceBackend, DeviceStatus, DeviceToy } from './types'
import { isLovenseBridgeBackend } from './types'

export class DeviceControllerCore {
  protected client: ButtplugClient | null = null
  protected ble = new LovenseWebBluetooth()
  protected backend: DeviceBackend = 'lovense'
  protected lovenseRaw = ''
  protected lovense = new LovenseConnectClient()
  protected intifaceUrl = 'ws://127.0.0.1:12345'
  protected onStatus: (s: DeviceStatus) => void
  /** Bumped by Stop / disconnect so every in-flight pattern exits. */
  protected stopGen = 0
  protected playSeq = 0
  /** Live pattern per toy — different toys can play at the same time. */
  protected plays = new Map<string, PlaySession>()
  /** Orb level from concurrent plays (max). */
  protected pulseLevels = new Map<string, number>()
  /** Toy ids that should not receive buzz (Lovense bridge) */
  protected disabledToyIds = new Set<string>()
  /** Per-toy motor subset (1-based). Missing id = all motors. */
  protected toyMotorMasks = new Map<string, number[]>()
  /** Global + per-toy max vibe strength (1–8 scale). */
  protected menuMaxVibe = 8
  protected toyMaxVibe = new Map<string, number>()
  /** BLE device id / mac → user product reassignment */
  protected toyIdentity: Record<string, ToyIdentityOverride> = {}
  /** Round-robin index so concurrent multi-toy setups share load fairly */
  protected buzzRr = 0

  constructor(onStatus: (s: DeviceStatus) => void) {
    this.onStatus = onStatus
    this.ble.setOnLost(() => {
      if (this.backend === 'bluetooth') {
        if (this.ble.linked) {
          const names = this.ble
            .allInfo()
            .map((t) => t.name)
            .filter(Boolean)
          this.push(`Linked · ${names.join(' · ')}`)
        } else {
          this.push('Disconnected')
        }
      }
    })
    this.ble.setOnInfo(() => {
      if (this.backend !== 'bluetooth') return
      if (!this.ble.linked) {
        if (this.ble.reconnecting) this.push('Reconnecting toys…')
        return
      }
      const names = this.ble
        .allInfo()
        .map((t) => t.name)
        .filter(Boolean)
      // #region agent log
      agentDbg('D', 'controller.ts:onInfo', 'ui paint', {
        n: names.length,
        names,
      })
      // #endregion
      this.push(`Linked · ${names.join(' · ')}`)
    })
  }

  get activeBackend() {
    return this.backend
  }

  get isReconnecting() {
    return this.backend === 'bluetooth' && this.ble.reconnecting
  }

  get isConnected() {
    if (this.backend === 'bluetooth') return this.ble.linked
    if (this.backend === 'intiface') return !!this.client?.connected
    if (isLovenseBridgeBackend(this.backend)) return !!this.lovense.base
    return false
  }

  setIntifaceUrl(url: string) {
    this.intifaceUrl = url.trim() || 'ws://127.0.0.1:12345'
  }

  setLovenseLocalIp(localIp: string) {
    this.lovenseRaw = isEmptyLovenseLocalIp(localIp) ? '' : localIp.trim()
    this.lovense.setLocalIp(this.lovenseRaw)
  }

  get lovenseLocalIp() {
    return this.lovenseRaw
  }

  /** APPID is optional browser storage only; LAN Connect does not use it. */
  setLovenseAppId(_appId: string) {
    /* no-op for device layer */
  }

  setDisabledToys(ids: string[]) {
    this.disabledToyIds = new Set(
      (ids || []).filter((x) => typeof x === 'string' && x.trim()),
    )
  }

  /**
   * Which motors to drive on a multi-motor toy (1-based).
   * Empty / omit = both (all). Example: [1] = motor 1 only.
   */
  setToyMotorMasks(masks: Record<string, number[]>) {
    this.toyMotorMasks.clear()
    for (const [id, arr] of Object.entries(masks || {})) {
      if (!id || !Array.isArray(arr)) continue
      const motors = [
        ...new Set(
          arr
            .map((n) => Math.round(Number(n)))
            .filter((m) => m >= 1 && m <= 3),
        ),
      ].sort()
      if (motors.length) this.toyMotorMasks.set(id, motors)
    }
  }

  /** Cap pattern peak strength (1–8) globally and per linked toy. */
  setMaxVibeCaps(menuMax: number, perToy: Record<string, number>) {
    const global = Math.min(8, Math.max(1, Math.round(Number(menuMax) || 8)))
    this.menuMaxVibe = global
    this.toyMaxVibe.clear()
    for (const [id, raw] of Object.entries(perToy || {})) {
      if (!id) continue
      const n = Math.min(8, Math.max(1, Math.round(Number(raw) || global)))
      this.toyMaxVibe.set(id, n)
    }
  }

  protected maxVibeScale(toyId?: string): number {
    const cap =
      toyId && this.toyMaxVibe.has(toyId)
        ? this.toyMaxVibe.get(toyId)!
        : this.menuMaxVibe
    return Math.min(8, Math.max(1, cap)) / 8
  }

  /** User model reassignment (N0104 → Gemini). Empty product clears override. */
  setToyIdentity(map: Record<string, ToyIdentityOverride>) {
    this.toyIdentity = { ...(map || {}) }
  }

  /** Re-emit Linked inventory after identity/mask changes. */
  refreshToys() {
    if (this.backend === 'bluetooth') {
      if (!this.ble.linked) {
        this.push('Not connected')
        return
      }
      const names = this.bleToys()
        .map((t) => t.name)
        .filter(Boolean)
      this.push(
        names.length ? `Linked · ${names.join(' · ')}` : 'Not connected',
      )
      return
    }
    if (isLovenseBridgeBackend(this.backend) && this.lovense.base) {
      this.push(this.lovense.base)
      return
    }
    // fallthrough: re-notify current status paint path
    this.push('Ready')
  }

  protected masksForApi(stepMask?: number[], toyId?: string): Record<string, number[]> {
    const out: Record<string, number[]> = {}
    const ids = new Set<string>()
    for (const t of this.buzzableInventory()) {
      if (t.id) ids.add(t.id)
    }
    if (toyId) ids.add(toyId)
    // Lovense inventory when not yet filtered
    if (isLovenseBridgeBackend(this.backend)) {
      for (const t of this.lovense.toys) {
        if (t.id && this.toyIsBuzzable(t.id)) ids.add(t.id)
      }
    }
    for (const id of ids) {
      const toyMask = this.toyMotorMasks.get(id)
      const combined = combineMotorMasks(toyMask, stepMask)
      if (combined) out[id] = combined
    }
    return out
  }

  protected toyIsBuzzable(id: string): boolean {
    return Boolean(id) && !this.disabledToyIds.has(id)
  }

  /** Connected inventory that is allowed to buzz. */
  protected buzzableInventory(): DeviceToy[] {
    if (this.backend === 'bluetooth') {
      return this.bleToys().filter((t) => this.toyIsBuzzable(t.id))
    }
    if (isLovenseBridgeBackend(this.backend)) {
      return lovenseToDeviceToys(this.lovense.toys, this.toyIdentity).filter(
        (t) =>
          this.toyIsBuzzable(t.id) && t.connected !== false,
      )
    }
    if (this.backend === 'intiface' && this.client?.connected) {
      return [...this.client.devices.values()]
        .filter((d) => deviceHasAnyOutput(d))
        .map((d) => ({
          id: String(d.index),
          name: d.displayName || d.name,
          source: 'intiface' as const,
        }))
        .filter((t) => this.toyIsBuzzable(t.id))
    }
    return []
  }

  protected bleToys(): DeviceToy[] {
    const identity = this.toyIdentity
    return this.ble
      .allInfo()
      .filter((info) => info.connected !== false)
      .map((info) => {
      const base: DeviceToy = {
        id: info.id || 'ble',
        name: info.name || 'Toy',
        toyType: info.toyType || 'lovense',
        connected: true,
        status: 'online',
        motors: info.motors || 1,
        functions: info.functions || ['Vibrate'],
        battery:
          info.battery != null && Number.isFinite(info.battery)
            ? info.battery
            : null,
        secondary: info.secondary || {
          rotate: false,
          air: false,
          pump: false,
          thrust: false,
        },
        source: 'bluetooth' as const,
        extra: {
          firmware: info.firmware,
          modelCode: info.modelCode,
          mac: info.mac,
          typeRaw: info.typeRaw,
          deviceStatus: info.deviceStatus,
          batch: info.batch,
        },
      }
      return applyToyIdentity(base, identity)
    })
  }

  /**
   * One physical toy per buzz. Prefer pattern-capable toys so a vibe tip
   * never also fires thrusters/rotators as free extras.
   * Round-robins when several match.
   */
  protected pickSessionToy(opts?: {
    patternId?: PatternId
    toyId?: string
  }): { id: string; name: string } | null {
    // Explicit column / feature target - one tip-unit toy
    if (opts?.toyId && this.toyIsBuzzable(opts.toyId)) {
      const hit = this.buzzableInventory().find((t) => t.id === opts.toyId)
      if (hit) return { id: hit.id, name: hit.name || hit.id }
      if (isLovenseBridgeBackend(this.backend)) {
        const t = this.lovense.toys.find((x) => x.id === opts.toyId)
        if (t) {
          return {
            id: t.id,
            name: String(t.name || t.nickName || t.id),
          }
        }
      }
      return { id: opts.toyId, name: opts.toyId }
    }

    let pool = this.buzzableInventory()
    if (opts?.patternId) {
      const def = getPattern(opts.patternId)
      if (def) {
        const needs = patternNeeds(def)
        const fit = pool.filter((t) =>
          patternFitsToy(needs, t, def.forProducts),
        )
        if (fit.length) pool = fit
        else {
          // No family match - refuse multi-cast dump onto wrong toys
          return null
        }
      }
    }

    if (!pool.length) return null
    const pick = pool[this.buzzRr % pool.length]!
    this.buzzRr = (this.buzzRr + 1) % 1_000_000
    return { id: pick.id, name: pick.name || pick.id }
  }

  protected wakePlay(session: PlaySession) {
    if (session.timer) {
      clearTimeout(session.timer)
      session.timer = null
    }
    if (session.waitResolve) {
      const resolve = session.waitResolve
      session.waitResolve = null
      resolve()
    }
  }

  protected abortAllPlays() {
    this.stopGen++
    for (const session of this.plays.values()) this.wakePlay(session)
    this.plays.clear()
    this.pulseLevels.clear()
    document.documentElement.classList.remove('is-buzzing')
    document.documentElement.style.setProperty('--pulse-level', '0')
  }

  protected isLive(session: PlaySession): boolean {
    return (
      session.stopAt === this.stopGen &&
      this.plays.get(session.toyId)?.id === session.id
    )
  }

  protected replacePlay(
    toyId: string,
    name: string,
    driveAxis: LovenseToy['driveAxis'] | null,
  ): PlaySession {
    const prev = this.plays.get(toyId)
    if (prev) this.wakePlay(prev)
    const session: PlaySession = {
      id: ++this.playSeq,
      toyId,
      name,
      driveAxis,
      stopAt: this.stopGen,
      timer: null,
      waitResolve: null,
    }
    this.plays.set(toyId, session)
    return session
  }

  protected beginPlay(opts?: {
    patternId?: PatternId
    toyId?: string
  }): PlaySession {
    const driveAxis = driveAxisForPattern(opts?.patternId)
    const pick = this.pickSessionToy(opts)
    if (!pick) {
      if (opts?.patternId) {
        throw new Error(
          `No enabled toy can play -${opts.patternId}- - turn buzz On on a matching Linked toy`,
        )
      }
      throw new Error(
        'No toys enabled for buzz - turn buzz On on a Linked toy (or Scan again)',
      )
    }
    return this.replacePlay(pick.id, pick.name, driveAxis)
  }

  protected endPlay(session: PlaySession) {
    if (this.plays.get(session.toyId)?.id === session.id) {
      this.plays.delete(session.toyId)
    }
    this.pulseLevels.delete(session.toyId)
    this.syncPulseUi()
  }

  protected syncPulseUi() {
    let max = 0
    for (const level of this.pulseLevels.values()) {
      if (level > max) max = level
    }
    document.documentElement.style.setProperty('--pulse-level', String(max))
    document.documentElement.classList.toggle('is-buzzing', max > 0.02)
  }

  get lovenseBase() {
    return this.lovense.base
  }

  get isLocalEmu() {
    return (
      this.backend === 'emu' ||
      (isLovenseBridgeBackend(this.backend) && isLovenseLocalEmuBase(this.lovense.base))
    )
  }

/**
 * Full-scope check via app bridge (probe → Function → GetToys).
 */
  protected waitMs(session: PlaySession, ms: number): Promise<void> {
    return new Promise((resolve) => {
      session.waitResolve = resolve
      session.timer = setTimeout(() => {
        session.timer = null
        session.waitResolve = null
        resolve()
      }, Math.max(0, ms))
    })
  }

  protected push(message: string) {
    let toys: DeviceToy[] = []
    if (this.backend === 'bluetooth') {
      toys = this.bleToys()
    } else if (isLovenseBridgeBackend(this.backend)) {
      toys = lovenseToDeviceToys(this.lovense.toys, this.toyIdentity)
    } else if (this.backend === 'intiface') {
      toys = intifaceDeviceToys(this.client)
    }

    this.onStatus({
      backend: this.backend,
      connected: this.isConnected,
      devices: toys.map((t) => t.name),
      toys,
      endpoint:
        isLovenseBridgeBackend(this.backend) && this.lovense.base
          ? this.lovense.base
          : this.backend === 'intiface'
            ? this.intifaceUrl
            : undefined,
      message,
    })
  }
}

