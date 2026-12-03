/**
 * Direct Lovense Web Bluetooth for desktop browsers.
 * ASCII UART (same protocol as Lovense BLE UART toys).
 *
 * Web Bluetooth only exposes services listed at requestDevice time.
 * Buttplug recommends gen1 + gen2 + 32 gen‑3 variants (34 total).
 * @see https://buttplug.io/stpihkal/protocols/lovense/
 */

import { productIdFromModelCode, normalizeModelCode } from '../../utils/toyIdentity'

export const GEN1 = '0000fff0-0000-1000-8000-00805f9b34fb'
export const GEN2 = '6e400001-b5a3-f393-e0a9-e50e24dcca9e'
const GEN3_TAIL = '4bd4-bbd5-a6920e4c5653'

/**
 * optionalServices for requestDevice.
 * Keep this modest and well-known — oversized / exotic lists have been observed
 * to fail requestDevice on Chromium (instant NotFoundError "cancelled").
 *
 * Fixed services from buttplug-device-config + stpihkal XY×Z pattern (32 gen‑3).
 */
export function optionalServiceUuids(): string[] {
  const out = new Set<string>([
    GEN1,
    GEN2,
    // From buttplug-device-config lovense.btle.services
    '50300001-0024-4bd4-bbd5-a6920e4c5653',
    '57300001-0023-4bd4-bbd5-a6920e4c5653',
    '5a300001-0024-4bd4-bbd5-a6920e4c5653',
    '50300001-0023-4bd4-bbd5-a6920e4c5653',
    '53300001-0023-4bd4-bbd5-a6920e4c5653',
    '5a300001-0023-4bd4-bbd5-a6920e4c5653',
    '4f300001-0023-4bd4-bbd5-a6920e4c5653',
    '42300001-0023-4bd4-bbd5-a6920e4c5653',
    '43300001-0023-4bd4-bbd5-a6920e4c5653',
  ])
  // stpihkal: X∈{4,5}, Y∈0–f, Z∈{3,4} → 64 variants (recommended approx 32+)
  for (const x of ['4', '5']) {
    for (let y = 0; y < 16; y++) {
      const xy = `${x}${y.toString(16)}`
      for (const z of ['3', '4']) {
        out.add(`${xy}300001-002${z}-${GEN3_TAIL}`)
      }
    }
  }
  return [...out]
}

export const OPTIONAL_SERVICES = optionalServiceUuids()

/** Minimal filters — namePrefix only (service filters optional). */
export const NAME_FILTERS: BluetoothLEScanFilter[] = [
  { namePrefix: 'LVS-' },
  { namePrefix: 'LVS' },
  { namePrefix: 'LOVE-' },
]

/** Options for requestDevice — call from a user-activation click. */
export function blePickerOptions(): RequestDeviceOptions {
  return {
    filters: NAME_FILTERS,
    optionalServices: OPTIONAL_SERVICES,
  }
}

export function canWrite(ch: BluetoothRemoteGATTCharacteristic): boolean {
  const p = ch.properties
  return Boolean(p.write || p.writeWithoutResponse)
}

export function preferWrite(
  chs: BluetoothRemoteGATTCharacteristic[],
): BluetoothRemoteGATTCharacteristic | null {
  if (!chs.length) return null
  return (
    chs.find((c) => /0002|fff2/i.test(c.uuid) && canWrite(c)) ||
    chs.find((c) => c.properties.writeWithoutResponse) ||
    chs.find((c) => c.properties.write) ||
    chs[0] ||
    null
  )
}

export function firstGroupTail(uuid: string): string {
  const first = uuid.toLowerCase().split('-')[0] || ''
  return first.length >= 4 ? first.slice(-4) : first
}

export function isLovenseGen3Service(uuid: string): boolean {
  const s = uuid.toLowerCase()
  return (
    s.includes('4bd4-bbd5') ||
    s.endsWith('a6920e4c5653') ||
    s.endsWith('a6921c11fcad') ||
    (firstGroupTail(s) === '0001' && s.includes('-002'))
  )
}

/** Pull a Bluetooth MAC out of a chooser / DeviceType string when present. */
export function extractMacAddress(raw: string): string | null {
  const text = String(raw || '')
  const colon = text.match(
    /\b([0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){5})\b/,
  )
  if (colon) return colon[1]!.toUpperCase()
  const dashed = text.match(
    /\b([0-9A-Fa-f]{2}(?:-[0-9A-Fa-f]{2}){5})\b/,
  )
  if (dashed) return dashed[1]!.replace(/-/g, ':').toUpperCase()
  const packed = text.match(/\b([0-9A-Fa-f]{12})\b/)
  if (packed) {
    return (
      packed[1]!.match(/.{1,2}/g)?.join(':').toUpperCase() || null
    )
  }
  return null
}

/** Strip trailing "(AA:BB:…)" Windows sometimes appends for duplicate names. */
export function stripMacFromName(raw: string): string {
  return String(raw || '')
    .replace(/\s*\((?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\)\s*$/i, '')
    .replace(/\s*\([0-9A-Fa-f]{12}\)\s*$/i, '')
    .trim()
}

export function buildInfo(id: string, rawName: string): WebBleToyInfo {
  const macFromName = extractMacAddress(rawName)
  const cleaned = stripMacFromName(rawName)
  const name = cleaned.replace(/^LVS-/i, '') || cleaned || rawName || 'Toy'
  const lower = `${rawName} ${name}`.toLowerCase()
  const fromCode = productIdFromModelCode(name) || productIdFromModelCode(rawName)
  const productHint = fromCode || (/\bnora\b/i.test(lower) ? 'nora' : '')
  const rotate =
    productHint === 'nora' ||
    /\bnora\b|\bmax\b|\bedge\b|\bosci|\bsolace|\bmission|\bgush|\bflexer|\bvulse/.test(
      lower,
    )
  const thrust = /\bmission|\bsolace|\bgravity|\bflexer/.test(lower)
  const air = /\bmax\b|\bair\b|\bpump\b/.test(lower)
  const dual =
    Boolean(fromCode && fromCode !== 'nora' && fromCode !== 'max') ||
    /\bedge\b|\bgemini\b|\bdolce\b|\blapis\b/.test(lower)
  // Max is 1 vibe + air — do not treat as dual from the old broad regex.
  const motors = dual ? 2 : 1
  const functions = ['Vibrate']
  if (motors > 1) {
    for (let m = 1; m <= motors; m++) functions.push(`Vibrate${m}`)
  }
  if (rotate) functions.push('Rotate')
  if (thrust) functions.push('Thrust')
  if (air) functions.push('Air')
  const displayName =
    fromCode === 'gemini'
      ? 'Gemini'
      : fromCode
        ? fromCode.charAt(0).toUpperCase() + fromCode.slice(1)
        : name
  return {
    id: id || 'ble',
    name: displayName,
    toyType: productHint || (/\bnora\b/i.test(lower) ? 'nora' : name),
    connected: true,
    secondary: { rotate, air, pump: air, thrust },
    functions,
    motors,
    battery: null,
    firmware: null,
    modelCode: fromCode ? normalizeModelCode(name) || normalizeModelCode(rawName) : null,
    mac: macFromName,
    typeRaw: null,
    deviceStatus: null,
    batch: null,
  }
}

/** Map DeviceType letter / name / factory code to display product. */
export function productFromTypeReply(raw: string): string {
  const t = raw.trim()
  if (!t) return ''
  const known = [
    'nora',
    'lush',
    'edge',
    'solace',
    'hush',
    'domi',
    'max',
    'gemini',
    'dolce',
    'osci',
    'ambi',
    'ferri',
    'gush',
    'hyphy',
    'flexer',
    'ridge',
    'lapis',
    'gravity',
    'calor',
  ]
  const low = t.toLowerCase()
  for (const k of known) {
    if (low.includes(k)) return k.charAt(0).toUpperCase() + k.slice(1)
  }
  const code = t.split(/[:;]/)[0]?.trim().toUpperCase()
  const fromFactory = productIdFromModelCode(code)
  if (fromFactory) {
    return fromFactory.charAt(0).toUpperCase() + fromFactory.slice(1)
  }
  const map: Record<string, string> = {
    A: 'Nora',
    C: 'Nora',
    B: 'Max',
    L: 'Ambi',
    S: 'Lush',
    Z: 'Hush',
    W: 'Domi',
    P: 'Edge',
    O: 'Osci',
    H: 'Solace',
  }
  if (code && map[code]) return map[code]!
  return ''
}

export function applyProductName(info: WebBleToyInfo, product: string): WebBleToyInfo {
  if (!product) return info
  const rebuilt = buildInfo(info.id, product)
  return {
    ...rebuilt,
    id: info.id,
    name: product,
    toyType: product.toLowerCase(),
    battery: info.battery,
    firmware: info.firmware,
    modelCode: info.modelCode,
    mac: info.mac,
    typeRaw: info.typeRaw,
    deviceStatus: info.deviceStatus,
    batch: info.batch,
    connected: info.connected,
  }
}

export function preferNotify(
  chs: BluetoothRemoteGATTCharacteristic[],
): BluetoothRemoteGATTCharacteristic | null {
  if (!chs.length) return null
  return (
    chs.find((c) => /0003|fff1/i.test(c.uuid) && c.properties.notify) ||
    chs.find((c) => c.properties.notify) ||
    chs.find((c) => c.properties.indicate) ||
    null
  )
}

export function canNotify(ch: BluetoothRemoteGATTCharacteristic): boolean {
  return Boolean(ch.properties.notify || ch.properties.indicate)
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

/** Race a GATT promise so a powered-off toy cannot hang the whole panel. */
export function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  return Promise.race([
    p.finally(() => {
      if (timer !== undefined) clearTimeout(timer)
    }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), ms)
    }),
  ])
}

/** Lovense firmware misspells "unknown" as "unkown" on unsupported cmds. */
export function isGarbageModelCode(code: string | null | undefined): boolean {
  return Boolean(code && /^unkn?own$/i.test(code.trim()))
}

/** Reject Status:/GetBatch: error replies mistaken for DeviceType. */
export function looksLikeDeviceTypeReply(part: string): boolean {
  const bits = part.split(':').map((s) => s.trim()).filter(Boolean)
  if (!bits.length) return false
  if (isGarbageModelCode(bits[0])) return false
  const second = (bits[1] || '').toLowerCase()
  if (second === 'status' || second === 'getbatch' || second === 'battery') {
    return false
  }
  return true
}

/** Chrome NotFoundError / user closed the Bluetooth chooser. */
export function isBlePickerCancel(e: unknown): boolean {
  const name = e instanceof Error ? e.name : ''
  const msg = e instanceof Error ? e.message : String(e)
  return (
    name === 'NotFoundError' ||
    /cancel|choos|no device selected|no device/i.test(msg)
  )
}

export function blePickerPromptName(): string {
  try {
    const ua =
      typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : ''
    if (/\bElectron\//i.test(ua)) return 'Bluetooth'
    return 'Chrome Bluetooth'
  } catch {
    return 'Bluetooth'
  }
}

export function mapBleError(e: unknown, fallback: string): Error {
  const name = e instanceof Error ? e.name : ''
  const msg = e instanceof Error ? e.message : String(e)
  if (isBlePickerCancel(e)) {
    return new Error(
      `Cancelled · keep the toy on and nearby, then Link toy again (${blePickerPromptName()} pick)`,
    )
  }
  if (name === 'SecurityError' || /secure|permission|blocked/i.test(msg)) {
    return new Error(msg || 'Bluetooth blocked')
  }
  if (
    name === 'NetworkError' ||
    /connection failed|gatt|link timed out|NetworkError/i.test(msg)
  ) {
    return new Error('Link failed · close Windows Bluetooth pairing and retry')
  }
  if (/No write characteristic/i.test(msg)) {
    return new Error(msg)
  }
  return new Error(msg || fallback)
}

export function webBluetoothShellBlocked(): string | null {
  try {
    const ua =
      typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : ''
    // Cursor Simple Browser exposes navigator.bluetooth but never wires the
    // OS chooser — requestDevice rejects in ~10ms. Just The Tip's Electron
    // shell handles select-bluetooth-device, so leave Electron alone.
    if (/\bCursor\//i.test(ua)) {
      return 'Open Just The Tip in Chrome, Edge, or the desktop app to use Bluetooth'
    }
    return null
  } catch {
    return null
  }
}

export function webBluetoothSupported(): boolean {
  try {
    if (webBluetoothShellBlocked()) return false
    return Boolean(
      typeof navigator !== 'undefined' &&
        navigator.bluetooth &&
        typeof navigator.bluetooth.requestDevice === 'function',
    )
  } catch {
    return false
  }
}

export function webBluetoothUnavailableMessage(): string {
  return (
    webBluetoothShellBlocked() ||
    'Bluetooth is not available in this browser'
  )
}

/**
 * Per-device key. `device.id` is unique when present; the old name-based
 * fallback collided for two units of the same model (second Nora evicted
 * the first from the bound map).
 */
const fallbackIds = new WeakMap<BluetoothDevice, string>()
let fallbackSeq = 0

export function stableDeviceId(device: BluetoothDevice): string {
  if (device.id) return device.id
  const existing = fallbackIds.get(device)
  if (existing) return existing
  const made = `ble-${(device.name || 'toy').replace(/\s+/g, '-')}-${++fallbackSeq}`
  fallbackIds.set(device, made)
  return made
}

/** Chrome flag that enables navigator.bluetooth.getDevices(). */
export const BLE_PERSIST_FLAG_URL =
  'chrome://flags/#enable-web-bluetooth-new-permissions-backend'

/**
 * Can the page re-open toys after a refresh without the chooser?
 * Needs getDevices(), which Chrome keeps behind a flag on desktop.
 */
export function bleSilentReconnectSupported(): boolean {
  try {
    if (typeof navigator === 'undefined' || !navigator.bluetooth) return false
    const bt = navigator.bluetooth as Bluetooth & {
      getDevices?: () => Promise<BluetoothDevice[]>
    }
    return typeof bt.getDevices === 'function'
  } catch {
    return false
  }
}

export type WebBleToyInfo = {
  id: string
  name: string
  toyType: string
  connected: boolean
  secondary: {
    rotate: boolean
    air: boolean
    pump: boolean
    thrust: boolean
  }
  functions: string[]
  motors: number
  /** 0–100 from Battery; */
  battery: number | null
  /** FW field from DeviceType; */
  firmware: string | null
  /** Model letter (A/C Nora, S Lush…) */
  modelCode: string | null
  /** MAC from DeviceType; */
  mac: string | null
  /** Raw DeviceType; reply */
  typeRaw: string | null
  /** From Status:1; */
  deviceStatus: string | null
  /** From GetBatch; */
  batch: string | null
}

export type BleConnectHooks = {
  /** After user picks a device in the browser chooser, before GATT. */
  onPicked?: (name: string) => void
}

export type Bound = {
  device: BluetoothDevice
  server: BluetoothRemoteGATTServer
  tx: BluetoothRemoteGATTCharacteristic
  rx: BluetoothRemoteGATTCharacteristic | null
  info: WebBleToyInfo
  onLost: () => void
  onRx: (ev: Event) => void
  rxBuf: string
}
