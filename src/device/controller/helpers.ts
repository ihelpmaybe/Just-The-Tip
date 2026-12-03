import type { LovenseToy } from '../lovense'
import {
  getPattern,
  patternNeeds,
  type PatternId,
  type PatternSegment,
} from '../../utils/patterns'
import { patternFamily, patternUsesFullDrive } from '../../utils/patternFit'
import {
  applyToyIdentity,
  type ToyIdentityOverride,
} from '../../utils/toyIdentity'
import type { DeviceToy } from './types'

export function lovenseToDeviceToys(
  toys: LovenseToy[],
  identity?: Record<string, ToyIdentityOverride> | null,
): DeviceToy[] {
  return toys.map((t) =>
    applyToyIdentity(
      {
        id: t.id,
        name: t.name,
        nickName: t.nickName,
        toyType: t.toyType,
        connected: t.connected,
        status: t.status,
        battery: t.battery,
        motors: t.motors,
        functions: t.functions,
        secondary: t.secondary,
        extra: t.extra,
        source: 'lovense' as const,
      },
      identity,
    ),
  )
}

export function channelLabel(channel: string): string {
  const c = String(channel || '').toLowerCase()
  if (c === 'vibrate1' || c === 'm1') return 'M1'
  if (c === 'vibrate2' || c === 'm2') return 'M2'
  if (c === 'vibrate3' || c === 'm3') return 'M3'
  if (c === 'vibrate') return 'Vibe'
  if (c === 'rotate') return 'Rotate'
  if (c === 'thrust' || c === 'thrusting') return 'Thrust'
  if (c === 'air') return 'Air'
  if (c === 'pump') return 'Pump'
  if (c === 'all') return 'All'
  return channel
}

/** Map pattern family -> Lovense drive axis (rotate tips must not only vibe Nora). */
export function driveAxisForPattern(
  patternId?: PatternId,
): LovenseToy['driveAxis'] {
  if (!patternId) return 'full'
  const def = getPattern(patternId)
  if (!def) return 'full'
  const needs = patternNeeds(def)
  if (
    patternUsesFullDrive({
      id: def.id,
      name: def.name,
      blurb: def.blurb,
      tag: def.tag,
      needs,
    })
  ) {
    return 'full'
  }
  switch (patternFamily(needs)) {
    case 'rotate':
      return 'rotate'
    case 'thrust':
      return 'thrust'
    case 'air':
      return 'air'
    case 'vibe':
      return 'vibe'
    default:
      return 'full'
  }
}

/**
 * Lovense Function under ~1s often only blinks the LED on specialty axes.
 * Stretch each step to a min hold - do NOT peak-merge windows (that erased
 * pulse/soft variety into the same loud flat strip).
 */
export function thickenSpecialtySegments(
  segs: PatternSegment[],
): PatternSegment[] {
  const MIN = 1400
  if (!segs.length) return [{ level: 0.7, ms: 3000 }]
  return segs.map((s) => {
    const level = s.level < 0.04 ? 0 : s.level
    const seg: PatternSegment = {
      level,
      ms: Math.max(MIN, Math.max(1, s.ms)),
    }
    if (s.motorMask?.length) seg.motorMask = s.motorMask
    if (s.motorLevels?.length) seg.motorLevels = s.motorLevels
    return seg
  })
}