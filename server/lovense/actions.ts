/** Function action strings for Connect command channel. */
import type { ToyRow } from './toys.ts'

/** Which VibrateN channels to hit. null = all motors at level. */
function motorSelection(
  motorCount: number,
  mask?: number[] | null,
): Set<number> | null {
  const n = Math.max(1, Math.min(3, motorCount))
  if (!mask || !mask.length) return null
  const selected = new Set(
    mask
      .map((x) => Math.round(Number(x)))
      .filter((m) => m >= 1 && m <= n),
  )
  if (!selected.size || selected.size >= n) return null
  return selected
}

/** Menu/tip scale 0–20. Builds a Function `action` for every channel the toy reports. */
export function buildAction(
  level020: number,
  motorsOrToy:
    | number
    | Pick<
        ToyRow,
        | 'motors'
        | 'secondary'
        | 'functions'
        | 'name'
        | 'toyType'
        | 'motorMask'
        | 'motorLevels'
        | 'driveAxis'
      > = 1,
): string {
  const raw = Math.max(0, Math.min(20, Math.round(level020)))
  const level = raw
  const parts: string[] = []

  const toy =
    typeof motorsOrToy === 'object' && motorsOrToy
      ? motorsOrToy
      : null

  const axis = toy?.driveAxis || 'full'
  // Specialty tip lines (Nora rotate, Solace thrust, Max air) drive that axis only.
  // Pure secondary actions — pairing Vibrate:0 often becomes an LED blink only on Connect.
  if (axis === 'rotate') {
    return `Rotate:${level}`
  }
  if (axis === 'thrust') {
    return `Thrusting:${level}`
  }
  if (axis === 'air') {
    const air03 =
      level <= 0 ? 0 : Math.max(1, Math.min(3, Math.ceil((level / 20) * 3)))
    return level > 0
      ? `Air:${air03},AbsoluteAir:${level}`
      : `Air:0,AbsoluteAir:0`
  }

  let n = Math.max(
    1,
    Math.min(3, toy ? toy.motors || 1 : Number(motorsOrToy) || 1),
  )

  // Gemini / dual clamps often report incomplete motor counts from Connect;
  // always drive V1+V2 or motors stay silent while the toy still "lists".
  if (toy) {
    const label = `${toy.toyType || ''} ${toy.name || ''} ${(toy.functions || []).join(' ')}`.toLowerCase()
    if (/gemini|edge|dolce|lapis|magnet|clamp|twin|dual/.test(label)) {
      n = Math.max(n, 2)
    }
  }

  const only = motorSelection(n, toy?.motorMask)
  const lanes = toy?.motorLevels?.length ? toy.motorLevels : null

  // Vibration — dual/triple get numbered motors + master.
  // Standard API multi-action separator is comma (not semicolon — that is for Pattern).
  // Subset mask: e.g. M1 only → Vibrate1:level,Vibrate2:0 (no master Vibrate).
  // Split lanes: each motor carries its own level, so never send master Vibrate.
  if (n > 1 && lanes && level > 0) {
    for (let m = 1; m <= n; m++) {
      const on = !only || only.has(m)
      const lane = Math.max(0, Math.min(20, Math.round(Number(lanes[m - 1]) || 0)))
      parts.push(`Vibrate${m}:${on ? lane : 0}`)
    }
  } else if (n > 1) {
    for (let m = 1; m <= n; m++) {
      const on = !only || only.has(m)
      parts.push(`Vibrate${m}:${on ? level : 0}`)
    }
    if (!only) parts.push(`Vibrate:${level}`)
  } else {
    parts.push(`Vibrate:${level}`)
  }

  // `vibe` axis: motors only (no head rotate / air / thrust on multi-feature toys).
  if (toy && !only && axis !== 'vibe') {
    const blob =
      `${toy.toyType || ''} ${toy.name || ''} ${(toy.functions || []).join(' ')}`.toLowerCase()
    const sec = toy.secondary || {
      rotate: false,
      air: false,
      pump: false,
      thrust: false,
    }
    // Secondary axes on same tip curve (demo + real multi-feature toys).
    if (sec.rotate || /\brotate\b/.test(blob) || /\bnora\b/.test(blob)) {
      parts.push(`Rotate:${level}`)
    }
    if (
      sec.air ||
      sec.pump ||
      /\bair\b/.test(blob) ||
      /\bpump\b/.test(blob) ||
      /\bmax\b/.test(blob)
    ) {
      // Standard API Air is often 0–3; AbsoluteAir holds a 0–20 scale when supported.
      const air03 =
        level <= 0 ? 0 : Math.max(1, Math.min(3, Math.ceil((level / 20) * 3)))
      parts.push(`Air:${air03}`)
      parts.push(`AbsoluteAir:${level}`)
    }
    if (
      sec.thrust ||
      /\bthrust/.test(blob) ||
      /\bsolace\b/.test(blob)
    ) {
      parts.push(`Thrusting:${level}`)
    }
  }

  return [...new Set(parts)].join(',')
}

export function buildStop(
  motorsOrToy:
    | number
    | Pick<
        ToyRow,
        'motors' | 'secondary' | 'functions' | 'name' | 'toyType' | 'motorMask'
      > = 1,
): string {
  // Zero every channel we might have driven (safe over-zero; Connect ignores unknowns).
  const zero = buildAction(0, motorsOrToy)
    .split(/[,;]+/)
    .map((p) => p.replace(/:\d+\s*$/, ':0'))
  const extras = [
    'Vibrate:0',
    'Vibrate1:0',
    'Vibrate2:0',
    'Vibrate3:0',
    'All:0',
    'Rotate:0',
    'Air:0',
    'AbsoluteAir:0',
    'Thrusting:0',
  ]
  return [...new Set([...zero, ...extras])].join(',')
}

/**
 * Lovense Standard API: timeSec 0 = run until next command;
 * finite values must be greater than 1 (sub-second / ~1s → LED flash, no motor).
 * Never emit 0 < t ≤ 1.
 */
export function lovenseTimeSec(durationSec: number): number {
  const d = Number(durationSec)
  if (!Number.isFinite(d) || d <= 0) return 0
  if (d < 1.1) return 0
  return Math.min(600, Math.round(d * 10) / 10)
}

/** Single-feature test actions (one motor, thruster, air, etc.). */
export type LovenseChannel =
  | 'vibrate'
  | 'vibrate1'
  | 'vibrate2'
  | 'vibrate3'
  | 'rotate'
  | 'thrust'
  | 'air'
  | 'pump'
  | 'all'

export function buildChannelAction(
  channel: string,
  level020: number,
  motorCount = 2,
): string {
  const level = Math.max(0, Math.min(20, Math.round(level020)))
  const n = Math.max(1, Math.min(3, Math.round(Number(motorCount) || 1)))
  const ch = String(channel || 'vibrate')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')

  const zeroOtherVibes = (on: number) => {
    const parts: string[] = []
    for (let m = 1; m <= n; m++) {
      parts.push(`Vibrate${m}:${m === on ? level : 0}`)
    }
    return parts.join(',')
  }

  if (ch === 'vibrate1' || ch === 'm1' || ch === 'motor1') {
    return n > 1 ? zeroOtherVibes(1) : `Vibrate:${level}`
  }
  if (ch === 'vibrate2' || ch === 'm2' || ch === 'motor2') {
    return n > 1 ? zeroOtherVibes(2) : `Vibrate:${level}`
  }
  if (ch === 'vibrate3' || ch === 'm3' || ch === 'motor3') {
    return n > 2 ? zeroOtherVibes(3) : n > 1 ? zeroOtherVibes(1) : `Vibrate:${level}`
  }
  if (ch === 'rotate') return `Rotate:${level}`
  if (ch === 'thrust' || ch === 'thrusting') return `Thrusting:${level}`
  if (ch === 'air' || ch === 'absoluteair') {
    const air03 =
      level <= 0 ? 0 : Math.max(1, Math.min(3, Math.ceil((level / 20) * 3)))
    return `Air:${air03},AbsoluteAir:${level}`
  }
  if (ch === 'pump') {
    const p =
      level <= 0 ? 0 : Math.max(1, Math.min(3, Math.ceil((level / 20) * 3)))
    return `Pump:${p}`
  }
  // Nora vibe+rotate, Max vibe+air, etc. — drive every channel together
  if (ch === 'both' || ch === 'combo') {
    const parts = [`Vibrate:${level}`, `Rotate:${level}`, `Thrusting:${level}`]
    const air03 =
      level <= 0 ? 0 : Math.max(1, Math.min(3, Math.ceil((level / 20) * 3)))
    parts.push(`Air:${air03}`, `AbsoluteAir:${level}`, `All:${level}`)
    return parts.join(',')
  }
  if (ch === 'all') return `All:${level}`
  // all vibe motors on one toy
  if (n > 1) {
    const parts: string[] = []
    for (let m = 1; m <= n; m++) parts.push(`Vibrate${m}:${level}`)
    parts.push(`Vibrate:${level}`)
    return parts.join(',')
  }
  return `Vibrate:${level}`
}
