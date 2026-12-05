import {
  isRetiredTipPreset,
  STABLE_TIP_PRESET_ADDRESSES,
} from './tokens'
import { defaults, type Saved } from './settingsTypes'

export function normalizeToyMotorMasks(v: unknown): Record<string, number[]> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  const out: Record<string, number[]> = {}
  for (const [id, arr] of Object.entries(v as Record<string, unknown>)) {
    if (!id || typeof id !== 'string' || !Array.isArray(arr)) continue
    const motors = [
      ...new Set(
        arr
          .map((n) => Math.round(Number(n)))
          .filter((m) => m === 1 || m === 2 || m === 3),
      ),
    ].sort()
    if (motors.length) out[id] = motors
  }
  return out
}

export function clampInt(
  v: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const n = Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

/** Tip scale endpoints are real dollars — keep them sane, in cents. */
export function clampUsdTip(v: unknown, fallback: number): number {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.min(1_000_000, Math.round(n * 100) / 100)
}

export function normalizeAddrList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const row of raw) {
    const key = String(row || '')
      .trim()
      .toLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(key)
    if (out.length >= 48) break
  }
  return out
}

/** Native gas coin paint key in storage (runtime key is ''). */
export const NATIVE_PAINT_COIN_KEY = 'native'

/** Paint whitelist — keeps the native sentinel; addresses lowercased. */
export function normalizePaintCoinKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const row of raw) {
    const key = String(row ?? '')
      .trim()
      .toLowerCase()
    if (!key || seen.has(key)) continue
    if (key !== NATIVE_PAINT_COIN_KEY && isRetiredTipPreset(key)) continue
    seen.add(key)
    out.push(key)
    if (out.length >= 48) break
  }
  return out
}

/** Only the three known bridged stables may appear in acceptedStables. */
export function normalizeAcceptedStables(raw: unknown, legacyAll?: boolean): string[] {
  if (Array.isArray(raw)) {
    return normalizeAddrList(raw).filter((a) => STABLE_TIP_PRESET_ADDRESSES.has(a))
  }
  // Migrate old acceptStables boolean — false stays empty; true/undefined no longer auto-enables.
  if (legacyAll === true) return [...STABLE_TIP_PRESET_ADDRESSES]
  return []
}

/** True when a bridged stable is on the paint whitelist (selected chip). */
export function isAcceptedStableTip(
  paintOrAccepted: string[] | null | undefined,
  address: string | null | undefined,
): boolean {
  const key = String(address || '')
    .trim()
    .toLowerCase()
  if (!key || !STABLE_TIP_PRESET_ADDRESSES.has(key)) return false
  return (paintOrAccepted || []).some(
    (a) =>
      String(a || '')
        .trim()
        .toLowerCase() === key,
  )
}

/** Lovense-style strength ceiling for tip patterns (1 = soft … 8 = full). */
export function clampMenuMaxVibe(v: unknown, fallback = 8): number {
  return clampInt(v, 1, 8, fallback)
}

export function normalizeToyMaxVibe(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, number> = {}
  for (const [toyId, value] of Object.entries(raw as Record<string, unknown>)) {
    const id = String(toyId || '').trim()
    if (!id) continue
    out[id] = clampMenuMaxVibe(value, 8)
  }
  return out
}

export function resolveToyMaxVibe(
  toyId: string | undefined,
  saved: Pick<Saved, 'menuMaxVibe' | 'toyMaxVibe'>,
): number {
  const global = clampMenuMaxVibe(saved.menuMaxVibe, defaults.menuMaxVibe)
  if (toyId) {
    const row = saved.toyMaxVibe?.[toyId]
    if (row != null) return clampMenuMaxVibe(row, global)
  }
  return global
}

export function normalizeToyMenuUsd(
  raw: unknown,
): Record<string, { lo: number; hi: number }> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, { lo: number; hi: number }> = {}
  for (const [toyId, row] of Object.entries(raw as Record<string, unknown>)) {
    const id = String(toyId || '').trim()
    if (!id || !row || typeof row !== 'object' || Array.isArray(row)) continue
    const r = row as { lo?: unknown; hi?: unknown }
    const lo = clampUsdTip(r.lo, defaults.menuUsdLo)
    const hi = clampUsdTip(r.hi, defaults.menuUsdHi)
    out[id] = { lo, hi: Math.max(lo, hi) }
  }
  return out
}
