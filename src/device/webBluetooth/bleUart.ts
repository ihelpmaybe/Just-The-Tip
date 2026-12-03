/**
 * Direct Lovense Web Bluetooth for desktop browsers.
 * ASCII UART (same protocol as Lovense BLE UART toys).
 *
 * Web Bluetooth only exposes services listed at requestDevice time.
 * Buttplug recommends gen1 + gen2 + 32 gen‑3 variants (34 total).
 * @see https://buttplug.io/stpihkal/protocols/lovense/
 */

import {
  GEN1,
  GEN2,
  OPTIONAL_SERVICES,
  applyProductName,
  canWrite,
  canNotify,
  extractMacAddress,
  firstGroupTail,
  isGarbageModelCode,
  isLovenseGen3Service,
  looksLikeDeviceTypeReply,
  preferNotify,
  preferWrite,
  productFromTypeReply,
  withTimeout,
  type Bound,
  type WebBleToyInfo,
} from './bleEnv'

export type BleUartHooks = {
  bounds: Map<string, Bound>
  persistRemembered: () => void
  emitInfo: () => void
}

export async function uartWriteCmds(
    tx: BluetoothRemoteGATTCharacteristic,
    cmds: string[],
    timeoutMs = 2_000,
  ) {
    const enc = new TextEncoder()
    for (const c of cmds) {
      const u8 = enc.encode(c)
      const bytes = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)
      const modes: Array<'without' | 'with'> = tx.properties.writeWithoutResponse
        ? ['without', 'with', 'without']
        : ['with', 'without']
      let lastErr: unknown = null
      let wrote = false
      for (const mode of modes) {
        try {
          if (mode === 'without') {
            await withTimeout(
              tx.writeValueWithoutResponse(bytes),
              timeoutMs,
              'BLE write timed out',
            )
          } else {
            await withTimeout(
              tx.writeValueWithResponse(bytes),
              timeoutMs,
              'BLE write timed out',
            )
          }
          wrote = true
          break
        } catch (e) {
          lastErr = e
          // Hung GATT (powered-off toy): do not burn more timeouts on retries.
          if (e instanceof Error && /timed out/i.test(e.message)) throw e
        }
      }
      if (!wrote) {
        throw lastErr instanceof Error
          ? lastErr
          : new Error('BLE write failed')
      }
      await new Promise((r) => setTimeout(r, 30))
    }
  }
export function uartHandleRxEvent(hooks: BleUartHooks, id: string, ev: Event) {
    const b = hooks.bounds.get(id)
    if (!b) return
    const target = ev.target as BluetoothRemoteGATTCharacteristic | null
    const view = target?.value
    if (!view) return
    const chunk = new TextDecoder('utf-8').decode(view.buffer)
    if (!chunk) return
    b.rxBuf += chunk
    let buf = b.rxBuf
    while (true) {
      const semi = buf.indexOf(';')
      if (semi < 0) {
        if (buf.length > 220) buf = buf.slice(-48)
        b.rxBuf = buf
        break
      }
      const part = buf.slice(0, semi).trim()
      buf = buf.slice(semi + 1)
      b.rxBuf = buf
      if (part) uartHandleReply(hooks, id, part)
    }
  }

export function uartHandleReply(hooks: BleUartHooks, id: string, part: string) {
    const b = hooks.bounds.get(id)
    if (!b) return
    const low = part.toLowerCase()
    if (low === 'ok' || low === 'err') return

    let changed = false

    // Batch codes are 5–8 digits (e.g. 190124)
    if (/^\d{5,8}$/.test(part) && !part.includes(':')) {
      b.info = { ...b.info, batch: part }
      changed = true
    } else if (
      (part.includes(':') && looksLikeDeviceTypeReply(part)) ||
      productFromTypeReply(part)
    ) {
      // DeviceType → TYPE:FW:MAC  (or name:…)
      const product = productFromTypeReply(part)
      const bits = part.split(':').map((s) => s.trim()).filter(Boolean)
      const modelCode = bits[0] || null
      // Skip garbage codes like "unknown"/"unkown" from unsupported cmds
      const cleanCode =
        modelCode && !isGarbageModelCode(modelCode)
          ? modelCode
          : b.info.modelCode
      const firmware =
        bits[1] && !/^status$/i.test(bits[1]) && !/^getbatch$/i.test(bits[1])
          ? bits[1]
          : b.info.firmware
      let mac =
        extractMacAddress(part) ||
        (bits[2] && bits[2].length >= 12 ? bits[2] : null) ||
        b.info.mac
      if (mac && mac.length === 12 && !mac.includes(':')) {
        mac = mac.match(/.{1,2}/g)?.join(':').toUpperCase() || mac
      }
      let next: WebBleToyInfo = {
        ...b.info,
        typeRaw: product || cleanCode ? part : b.info.typeRaw,
        modelCode: cleanCode,
        firmware: firmware || null,
        mac,
      }
      if (product) next = applyProductName(next, product)
      b.info = next
      changed = true
    } else if (/^\d{1,3}$/.test(part)) {
      const n = Number(part)
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        /* ignore */
      } else if (b.info.battery == null || low.includes('battery')) {
        // First bare number after link is almost always Battery;
        b.info = { ...b.info, battery: n }
        changed = true
      } else if (n <= 20) {
        b.info = {
          ...b.info,
          deviceStatus: n === 2 ? 'normal' : String(n),
        }
        changed = true
      } else {
        b.info = { ...b.info, battery: n }
        changed = true
      }
    } else if (/battery/i.test(part)) {
      const m = part.match(/(\d{1,3})/)
      const n = m ? Number(m[1]) : NaN
      if (Number.isFinite(n) && n >= 0 && n <= 100) {
        b.info = { ...b.info, battery: n }
        changed = true
      }
    }

    if (changed) {
      hooks.persistRemembered()
      hooks.emitInfo()
    }
  }

export async function uartProbeToy(hooks: BleUartHooks, id: string, delayMs = 400) {
    const b = hooks.bounds.get(id)
    if (!b?.server.connected || !b.tx) return
    // Type then Battery; also status + batch for the panel
    if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs))
    try {
      await uartWriteCmds(b.tx, [
        'DeviceType;',
        'Battery;',
        'Status:1;',
        'GetBatch;',
      ])
    } catch {
      /* ignore */
    }
  }

export async function uartFindPair(
    server: BluetoothRemoteGATTServer,
    preferUuid?: string,
    opts?: { quick?: boolean; recover?: boolean },
  ): Promise<{
    tx: BluetoothRemoteGATTCharacteristic
    rx: BluetoothRemoteGATTCharacteristic | null
  } | null> {
    const deadline = Date.now() + (opts?.recover ? 1_200 : opts?.quick ? 4_000 : 12_000)
    const tryService = async (su: string) => {
      if (Date.now() > deadline) return null
      try {
        const svc = await withTimeout(
          server.getPrimaryService(su),
          opts?.recover ? 350 : opts?.quick ? 800 : 1_500,
          'Service lookup timed out',
        )
        const chs = await withTimeout(
          svc.getCharacteristics(),
          opts?.recover ? 350 : opts?.quick ? 800 : 1_500,
          'Characteristics timed out',
        )
        const writes = chs.filter(canWrite)
        const preferred = preferWrite(writes)
        if (!preferred) return null
        const rx =
          preferNotify(chs.filter(canNotify).filter((c) => c !== preferred)) ||
          preferNotify(chs.filter(canNotify))
        return { tx: preferred, rx }
      } catch {
        return null
      }
    }

    const hadPrefer = Boolean(preferUuid)
    if (preferUuid) {
      const hit = await tryService(preferUuid)
      if (hit) return hit
    }
    for (const su of [GEN1, GEN2]) {
      const hit = await tryService(su)
      if (hit) return hit
    }
    // Reconnect: skip the 70-UUID spray (that was ~12s×retries after refresh).
    if (!opts?.quick && !opts?.recover) {
      for (const su of OPTIONAL_SERVICES) {
        if (Date.now() > deadline) break
        if (su === GEN1 || su === GEN2) continue
        const hit = await tryService(su)
        if (hit) return hit
      }
    }

    // Show recovery with a remembered UART: fail fast and retry on the next ad.
    if (opts?.recover && hadPrefer) return null

    if (Date.now() > deadline) return null
    try {
      const services = await withTimeout(
        server.getPrimaryServices(),
        2_500,
        'Primary services timed out',
      )
      const ranked = [...services].sort((a, b) => {
        const score = (u: string) => {
          if (/fff0|6e400001/i.test(u)) return 0
          if (isLovenseGen3Service(u)) return 1
          return 2
        }
        return score(a.uuid) - score(b.uuid)
      })
      for (const svc of ranked) {
        if (Date.now() > deadline) break
        const uuid = svc.uuid.toLowerCase()
        if (uuid.includes('1800') || uuid.includes('1801')) continue
        try {
          const chs = await withTimeout(
            svc.getCharacteristics(),
            1_500,
            'Characteristics timed out',
          )
          const writes = chs.filter(canWrite)
          if (!writes.length) continue
          let tx: BluetoothRemoteGATTCharacteristic | null = null
          if (isLovenseGen3Service(uuid) || /fff0|6e400001/i.test(uuid)) {
            tx =
              writes.find((c) => firstGroupTail(c.uuid) === '0002') ||
              preferWrite(writes)
          } else {
            const notis = chs.filter((c) => c.properties.notify)
            if (writes.length && notis.length) tx = preferWrite(writes)
            else tx = preferWrite(writes)
          }
          if (!tx) continue
          const rx =
            preferNotify(chs.filter(canNotify).filter((c) => c !== tx)) ||
            preferNotify(chs.filter(canNotify))
          return { tx, rx }
        } catch {
          /* skip */
        }
      }
    } catch {
      /* ignore */
    }
    return null
  }

export function uartBuildCmds(
    vibe01: number,
    opts?: {
      rotate01?: number
      thrust01?: number
      air01?: number
      /** 1-based vibe motors. Empty/omit = all motors. */
      motors?: number[]
      /** Per-motor 0–1 levels (index 0 = M1) for split-lane patterns. */
      motorLevels?: number[]
    },
  ): string[] {
    const level = (x: number) =>
      Math.max(0, Math.min(20, Math.round(Math.max(0, Math.min(1, x)) * 20)))
    const v = level(vibe01)
    const r = level(opts?.rotate01 ?? 0)
    const t = level(opts?.thrust01 ?? 0)
    const a = level(opts?.air01 ?? 0)
    const motorMask = (opts?.motors || [])
      .map((n) => Math.round(Number(n)))
      .filter((m) => m >= 1 && m <= 3)
    const allMotors = !motorMask.length

    // Split lanes: each motor keeps its own level in the same write.
    const lanes = opts?.motorLevels || []
    if (lanes.length > 1 && r === 0 && t === 0 && a === 0) {
      const perMotor = [1, 2, 3].map((m) => {
        if (!allMotors && !motorMask.includes(m)) return 0
        const raw = lanes[m - 1]
        return raw == null ? 0 : level(raw)
      })
      if (perMotor.some((x) => x > 0)) {
        return perMotor.map((lv, i) => `Vibrate${i + 1}:${lv};`)
      }
    }

    if (v > 0 && r === 0 && t === 0 && a === 0) {
      // Partial mask must NOT include bare Vibrate:n — Gemini treats that as both.
      if (allMotors) {
        return [`Vibrate1:${v};`, `Vibrate2:${v};`, `Vibrate:${v};`]
      }
      return [1, 2, 3].map(
        (m) => `Vibrate${m}:${motorMask.includes(m) ? v : 0};`,
      )
    }
    if (r > 0 && v === 0 && t === 0 && a === 0) {
      return [`Rotate:${r};`]
    }
    if (t > 0 && v === 0 && r === 0 && a === 0) {
      return [`Thrusting:${t};`]
    }
    if (a > 0 && v === 0 && r === 0 && t === 0) {
      const air03 = Math.max(1, Math.min(3, Math.round((a / 20) * 3)))
      return [`Air:Level:${air03};`, `Air:${air03};`]
    }
    if (v === 0 && r === 0 && t === 0 && a === 0) {
      return [
        'Vibrate:0;',
        'Vibrate1:0;',
        'Vibrate2:0;',
        'Vibrate3:0;',
        'Rotate:0;',
        'Thrusting:0;',
      ]
    }
    const cmds: string[] = []
    if (allMotors) {
      cmds.push(`Vibrate:${v};`, `Vibrate1:${v};`, `Vibrate2:${v};`)
    } else {
      for (const m of [1, 2, 3]) {
        cmds.push(`Vibrate${m}:${motorMask.includes(m) ? v : 0};`)
      }
    }
    cmds.push(`Rotate:${r};`)
    if (t > 0) cmds.push(`Thrusting:${t};`)
    if (a > 0) {
      const air03 = Math.max(1, Math.min(3, Math.round((a / 20) * 3)))
      cmds.push(`Air:Level:${air03};`)
    }
    return cmds
  }
