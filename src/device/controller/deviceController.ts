import type { LovenseToy } from '../lovense'
import {
  expandPattern,
  getPattern,
  patternNeeds,
  type PatternId,
} from '../../utils/patterns'
import { patternUsesFullDrive } from '../../utils/patternFit'
import {
  channelLabel,
  thickenSpecialtySegments,
} from './helpers'
import {
  deviceHasAnyOutput,
  driveIntifaceDevice,
  refreshIntifaceStatus,
} from './intiface'
import type { PlaySession } from './playSession'
import { isLovenseBridgeBackend } from './types'
import { DeviceControllerConnect } from './deviceControllerConnect'

export class DeviceController extends DeviceControllerConnect {
  async solidBuzz(intensity: number, durationMs = 4000) {
    const level = Math.min(1, Math.max(0, intensity))
    const hold = Math.max(1500, Math.min(30000, Math.round(durationMs) || 4000))
    const target = this.beginPlay()
    this.push(
      `Solid buzz · ${target.name} · ${(level * 100).toFixed(0)}% · ${hold}ms`,
    )
    try {
      if (!this.isLive(target)) return
      await this.setLevel(level, hold, undefined, undefined, target)
      await this.waitMs(target, hold)
    } finally {
      if (this.isLive(target)) {
        try {
          await this.setLevel(0, 1000, undefined, undefined, target)
        } catch {
          /* toy may already be gone */
        }
        this.endPlay(target)
        if (
          isLovenseBridgeBackend(this.backend) ||
          this.backend === 'bluetooth'
        ) {
          this.push('Idle')
        } else {
          refreshIntifaceStatus(this.client, (m) => this.push(m), 'Idle')
        }
      }
    }
  }

  /**
   * Fire one feature on one toy (motor 1, thruster, rotate...).
   * Always targets that toy id regardless of -Buzz off-.
   */
  async testFeature(
    toyId: string,
    channel: string,
    durationMs = 3000,
    intensity = 0.95,
  ) {
    const hold = Math.max(1500, Math.min(15000, Math.round(durationMs) || 3000))
    const level = Math.min(1, Math.max(0.1, intensity))
    const label = channelLabel(channel)
    const ch = String(channel || '').toLowerCase()
    let driveAxis: LovenseToy['driveAxis'] = 'full'
    if (ch === 'rotate') driveAxis = 'rotate'
    else if (ch === 'thrust' || ch === 'thrusting') driveAxis = 'thrust'
    else if (ch === 'air' || ch === 'pump') driveAxis = 'air'
    else if (/^vibrate\d*$/.test(ch) || ch === 'm1' || ch === 'm2' || ch === 'm3')
      driveAxis = 'vibe'
    const play = this.replacePlay(toyId, toyId, driveAxis)
    this.push(`Test ${label} · ${hold}ms`)

    if (isLovenseBridgeBackend(this.backend)) {
      if (!this.lovense.base) {
        this.endPlay(play)
        throw new Error('Not connected')
      }
      if (!toyId) {
        this.endPlay(play)
        throw new Error('Toy id required')
      }
      try {
        if (!this.isLive(play)) return
        // Finite ≥1.2s (Connect ignores/LED-only below 1s)
        const sec = Math.max(1.2, Math.min(30, hold / 1000 + 0.25))
        await this.lovense.testChannel(toyId, channel, level, sec)
        await this.waitMs(play, hold)
      } finally {
        if (this.isLive(play)) {
          try {
            await this.lovense.stop((t) => t.id === toyId)
          } catch {
            /* ignore */
          }
          this.endPlay(play)
          this.push('Idle')
        }
      }
      return
    }

    // Bluetooth: drive one channel on one toy with true motor isolation
    if (this.backend === 'bluetooth') {
      if (!this.ble.linked) {
        this.endPlay(play)
        throw new Error('Not connected')
      }
      if (!toyId) {
        this.endPlay(play)
        throw new Error('Toy id required')
      }
      try {
        if (!this.isLive(play)) return
        await this.bleDriveChannel(toyId, ch, level)
        await this.waitMs(play, hold)
      } finally {
        if (this.isLive(play)) {
          try {
            await this.ble.stop([toyId])
          } catch {
            /* ignore */
          }
          this.endPlay(play)
          this.push('Idle')
        }
      }
      return
    }

    // Intiface: setLevel maps axis
    try {
      if (!this.isLive(play)) return
      await this.setLevel(level, hold, undefined, undefined, play)
      await this.waitMs(play, hold)
    } finally {
      if (this.isLive(play)) {
        try {
          await this.setLevel(0, 1000, undefined, undefined, play)
        } catch {
          /* ignore */
        }
        this.endPlay(play)
        refreshIntifaceStatus(this.client, (m) => this.push(m), 'Idle')
      }
    }
  }

  /** BLE single-channel test (M1/M2 independent, rotate, thrust…). */
  private async bleDriveChannel(
    toyId: string,
    channel: string,
    level01: number,
  ) {
    const ids = [toyId]
    const v = Math.min(1, Math.max(0, level01))
    if (channel === 'rotate') {
      await this.ble.drive(0, { rotate01: v, toyIds: ids })
      return
    }
    if (channel === 'thrust' || channel === 'thrusting') {
      await this.ble.drive(0, { thrust01: v, toyIds: ids })
      return
    }
    if (channel === 'air' || channel === 'pump') {
      await this.ble.drive(0, { air01: v, toyIds: ids })
      return
    }
    // Motor slots: vibrate1 / M1 / vibrate2 / both / all / vibrate
    let motors: number[] | undefined
    const m = channel.match(/^vibrate(\d)$/i) || channel.match(/^m(\d)$/i)
    if (m) {
      motors = [Number(m[1])]
    } else if (channel === 'both' || channel === 'all' || channel === 'vibrate') {
      motors = undefined // all
    } else if (channel === 'vibrate') {
      motors = undefined
    }
    await this.ble.drive(v, { toyIds: ids, motors })
  }

  /**
   * Play a tip/test pattern on one matching toy.
   * Other toys keep playing — Stop still halts every device.
   */
  async buzz(
    intensity: number,
    durationMs: number,
    pattern: PatternId = 'spark',
    targetToyId?: string,
  ) {
    const play = this.beginPlay({
      patternId: pattern,
      toyId: targetToyId,
    })
    const capScale = this.maxVibeScale(play.toyId)
    const level = Math.min(1, Math.max(0, intensity)) * capScale
    // Honor durationMs whenever provided so Special Commands can stretch
    // catalog patterns (e.g. 10s wave) and Basic Levels can hold a steady vibe.
    const def = getPattern(pattern)
    let segments = expandPattern(
      pattern,
      level,
      durationMs > 0 ? durationMs : undefined,
    )
    // Connect: sub-1s Function = LED blink only. Specialty axes (rotate...)
    // and simultaneous combo packages need long finite holds.
    const dualFull =
      Boolean(def) &&
      play.driveAxis === 'full' &&
      patternUsesFullDrive({
        id: def!.id,
        name: def!.name,
        blurb: def!.blurb,
        tag: def!.tag,
        needs: patternNeeds(def!),
      })
    if (
      isLovenseBridgeBackend(this.backend) &&
      play.driveAxis &&
      play.driveAxis !== 'vibe' &&
      (play.driveAxis !== 'full' || dualFull)
    ) {
      segments = thickenSpecialtySegments(segments)
    }
    const totalMs = segments.reduce((a, s) => a + s.ms, 0)
    this.push(
      `Buzz ${pattern} · ${play.name}${
        dualFull
          ? ' · vibe+rotate'
          : play.driveAxis && play.driveAxis !== 'full'
            ? ` · ${play.driveAxis}`
            : ''
      } · ${(level * 100).toFixed(0)}%${
        capScale < 0.999 ? ` · cap ${Math.round(capScale * 8)}/8` : ''
      } · ${totalMs}ms`,
    )

    try {
      for (const seg of segments) {
        if (!this.isLive(play)) return
        if (seg.level < 0.04) {
          await this.setLevel(0, 1000, undefined, undefined, play)
          await this.waitMs(play, seg.ms)
        } else {
          // Specialty single-axis: slight floor so head/thrust actually moves.
          // Dual combo keeps written levels so soft ≠ max ≠ pulse.
          const out =
            play.driveAxis === 'rotate' ||
            play.driveAxis === 'thrust' ||
            play.driveAxis === 'air'
              ? Math.max(0.28, seg.level)
              : seg.level
          await this.setLevel(out, seg.ms, seg.motorMask, seg.motorLevels, play)
          await this.waitMs(play, seg.ms)
        }
      }
    } finally {
      if (this.isLive(play)) {
        try {
          await this.setLevel(0, 1000, undefined, undefined, play)
        } catch {
          /* toy may already be gone */
        }
        this.endPlay(play)
        if (this.plays.size === 0) {
          if (
            isLovenseBridgeBackend(this.backend) ||
            this.backend === 'bluetooth'
          ) {
            this.push('Idle')
          } else {
            refreshIntifaceStatus(this.client, (m) => this.push(m), 'Idle')
          }
        }
      }
    }
  }

  private async setLevel(
    level: number,
    holdMs = 1000,
    stepMotorMask?: number[],
    /** Per-motor 0–1 levels (index 0 = M1) when the pattern runs split lanes. */
    motorLevels?: number[],
    play?: PlaySession,
  ) {
    const v = Math.min(1, Math.max(0, level))
    const lanes = motorLevels?.length
      ? motorLevels.map((x) => Math.min(1, Math.max(0, Number(x) || 0)))
      : undefined
    const sessionId = play?.toyId
    const driveAxis = play?.driveAxis || 'full'

    if (this.backend === 'bluetooth') {
      if (!this.ble.linked) {
        throw new Error('Not connected')
      }
      if (sessionId) {
        if (v > 0.02) this.pulseLevels.set(sessionId, v)
        else this.pulseLevels.delete(sessionId)
      }
      this.syncPulseUi()

      const blist = this.ble.allInfo().filter((t) => t.connected !== false)
      let ids: string[] = []
      if (sessionId) {
        if (blist.some((t) => t.id === sessionId) && this.toyIsBuzzable(sessionId)) {
          ids = [sessionId]
        }
      } else {
        ids = blist.filter((t) => this.toyIsBuzzable(t.id)).map((t) => t.id)
      }

      if (!ids.length) {
        throw new Error(
          'No toys enabled for buzz - turn buzz On on a Linked toy',
        )
      }

      if (v < 0.04) {
        await this.ble.stop(ids)
        return
      }

      const axis = driveAxis
      const masks = this.masksForApi(stepMotorMask, sessionId)

      for (const id of ids) {
        const motors = masks[id]
        const toy = this.bleToys().find((t) => t.id === id)
        const rotate = Boolean(toy?.secondary?.rotate)
        if (axis === 'rotate') {
          await this.ble.drive(0, { rotate01: v, toyIds: [id] })
        } else if (axis === 'thrust') {
          await this.ble.drive(0, { thrust01: v, toyIds: [id] })
        } else if (axis === 'air') {
          await this.ble.drive(0, { air01: v, toyIds: [id] })
        } else if (axis === 'vibe') {
          await this.ble.drive(v, {
            toyIds: [id],
            motors: motors?.length ? motors : undefined,
            motorLevels: lanes,
          })
        } else if (rotate) {
          await this.ble.drive(v, {
            rotate01: v,
            toyIds: [id],
            motors: motors?.length ? motors : undefined,
            motorLevels: lanes,
          })
        } else {
          await this.ble.drive(v, {
            toyIds: [id],
            motors: motors?.length ? motors : undefined,
            motorLevels: lanes,
          })
        }
      }
      return
    }

    if (isLovenseBridgeBackend(this.backend)) {
      if (!this.lovense.base) {
        throw new Error('Not connected')
      }
      const filter = sessionId
        ? (t: { id: string }) => t.id === sessionId
        : (t: { id: string }) => this.toyIsBuzzable(t.id)
      if (v < 0.04) {
        await this.lovense.stop(filter)
        return
      }
      const active = this.lovense.toys.filter(filter)
      if (!active.length) {
        throw new Error(
          'No toys enabled for buzz - turn buzz On on a Linked toy (or Scan again)',
        )
      }
      // Toy lock ∩ pattern step: empty mask = silence this step
      const masks = this.masksForApi(stepMotorMask, sessionId)
      if (sessionId) {
        const combined = masks[sessionId]
        if (Array.isArray(combined) && combined.length === 0) {
          await this.lovense.stop(filter)
          return
        }
      }
      /**
       * Connect motor vs LED:
       * - timeSec 0 = hold until next command (safe for ~400ms vibe steps)
       * - finite must be ≥ ~1.2s or you only get an LED blink
       * Specialty axes use thickened ms ≥ 1400 so finite holds work.
       */
      let sec = 0
      if (holdMs >= 1200) {
        sec = Math.max(1.2, Math.min(120, holdMs / 1000 + 0.2))
      }
      await this.lovense.drive(
        v,
        sec,
        filter,
        masks,
        driveAxis || undefined,
        lanes,
      )
      return
    }

    if (!this.client?.connected) {
      throw new Error('Intiface not connected')
    }
    const devices = [...this.client.devices.values()]
    const capable = devices.filter((d) => deviceHasAnyOutput(d))
    const allCapable = capable.length ? capable : devices
    if (!allCapable.length) {
      throw new Error('No toys found - pair in Intiface Central')
    }

    const targets = sessionId
      ? allCapable.filter((d) => String(d.index) === sessionId)
      : allCapable.filter((d) => this.toyIsBuzzable(String(d.index)))

    if (v < 0.04) {
      if (sessionId) {
        const d = targets[0]
        if (d) {
          try {
            await d.stop()
          } catch {
            /* ignore */
          }
        }
      } else {
        try {
          await this.client.stopAllDevices()
        } catch {
          /* ignore */
        }
      }
      return
    }

    if (!targets.length) {
      throw new Error(
        'No toys enabled for buzz - turn buzz On on a Linked toy',
      )
    }

    await driveIntifaceDevice(
      targets[0]!,
      v,
      driveAxis || 'full',
      lanes,
    )
  }

  async stopAll() {
    this.abortAllPlays()

    if (this.backend === 'bluetooth') {
      try {
        await Promise.race([
          this.ble.stop(),
          new Promise<void>((r) => setTimeout(r, 4_000)),
        ])
      } catch {
        /* ignore */
      }
      this.push('Stopped')
      return
    }

    if (isLovenseBridgeBackend(this.backend)) {
      try {
        await this.lovense.stop()
      } catch {
        /* ignore */
      }
      this.push('Stopped')
      return
    }

    if (this.client?.connected) {
      try {
        await this.client.stopAllDevices()
      } catch {
        /* ignore */
      }
      refreshIntifaceStatus(this.client, (m) => this.push(m), 'Stopped')
    }
  }
}
