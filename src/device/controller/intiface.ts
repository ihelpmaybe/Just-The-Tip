import {
  DeviceOutput,
  OutputType,
  type ButtplugClient,
  type ButtplugClientDevice,
} from 'buttplug'
import type { LovenseToy } from '../lovense'
import type { DeviceToy } from './types'

export type DeviceStatusPush = (message: string) => void

export function deviceHasAnyOutput(d: ButtplugClientDevice): boolean {
    const types = [
      OutputType.Vibrate,
      OutputType.Rotate,
      OutputType.Oscillate,
      OutputType.Constrict,
      OutputType.Inflate,
      OutputType.Position,
    ]
    if (types.some((t) => d.hasOutput(t))) return true
    for (const f of d.features.values()) {
      if (types.some((t) => f.hasOutput(t))) return true
    }
    return false
}

export async function driveIntifaceDevice(
    d: ButtplugClientDevice,
    v: number,
    axis: LovenseToy['driveAxis'] = 'full',
    motorLevels?: number[],
  ) {
    const ctors = [
      DeviceOutput.Vibrate,
      DeviceOutput.Rotate,
      DeviceOutput.Oscillate,
      DeviceOutput.Constrict,
      DeviceOutput.Inflate,
      DeviceOutput.Position,
    ] as const
    const types = [
      OutputType.Vibrate,
      OutputType.Rotate,
      OutputType.Oscillate,
      OutputType.Constrict,
      OutputType.Inflate,
      OutputType.Position,
    ] as const

    const allow = (type: (typeof types)[number]): boolean => {
      if (axis === 'rotate') return type === OutputType.Rotate
      if (axis === 'thrust') {
        return type === OutputType.Position || type === OutputType.Oscillate
      }
      if (axis === 'air') {
        return (
          type === OutputType.Constrict || type === OutputType.Inflate
        )
      }
      if (axis === 'vibe') return type === OutputType.Vibrate
      return true
    }

    let anyOk = false

    // Split lanes: give each vibrate feature its own level in feature order.
    let lanesDone = false
    if (motorLevels?.length && (axis === 'full' || axis === 'vibe')) {
      const vibeFeatures = [...d.features.values()].filter((f) =>
        f.hasOutput(OutputType.Vibrate),
      )
      if (vibeFeatures.length > 1) {
        for (let i = 0; i < vibeFeatures.length; i++) {
          const raw = motorLevels[i] ?? motorLevels[motorLevels.length - 1] ?? v
          const lv = Math.min(1, Math.max(0, raw))
          try {
            await vibeFeatures[i]!.runOutput(DeviceOutput.Vibrate.percent(lv))
            anyOk = true
            lanesDone = true
          } catch {
            try {
              await vibeFeatures[i]!.runOutput(DeviceOutput.Vibrate.value(lv))
              anyOk = true
              lanesDone = true
            } catch {
              /* feature rejected the split level */
            }
          }
        }
      }
    }

    for (let i = 0; i < ctors.length; i++) {
      const type = types[i]!
      if (!allow(type)) continue
      if (lanesDone && type === OutputType.Vibrate) continue
      const ctor = ctors[i]!
      if (!d.hasOutput(type)) {
        let featureOk = false
        for (const f of d.features.values()) {
          if (f.hasOutput(type)) {
            featureOk = true
            break
          }
        }
        if (!featureOk) continue
      }
      try {
        await d.runOutput(ctor.percent(v))
        anyOk = true
      } catch {
        try {
          await d.runOutput(ctor.value(v))
          anyOk = true
        } catch {
          /* channel unsupported at runtime */
        }
      }
    }
    if (!anyOk) {
      try {
        await d.runOutput(DeviceOutput.Vibrate.percent(v))
        anyOk = true
      } catch {
        try {
          await d.runOutput(DeviceOutput.Vibrate.value(v))
          anyOk = true
        } catch {
          /* fall through */
        }
      }
    }
    if (!anyOk) {
      throw new Error(
        `Toy -${d.displayName || d.name}- listed but rejected all motor commands - check Intiface device control / pairing`,
      )
    }
}

export function refreshIntifaceStatus(
  client: ButtplugClient | null,
  push: DeviceStatusPush,
  message?: string,
): void {
    const devices = client
      ? [...client.devices.values()].map((d) => d.displayName || d.name)
      : []
    push(
      message ??
      devices.length
          ? `Ready · ${devices.length} device(s)`
          : 'Connected — no devices',
    )
}

export function intifaceDeviceToys(client: ButtplugClient | null): DeviceToy[] {
    if (!client) return []
    return [...client.devices.values()].map((d) => {
      const functions: string[] = []
      const secondary = {
        rotate: false,
        air: false,
        pump: false,
        thrust: false,
      }
      let motors = 0
      const pushType = (type: OutputType) => {
        switch (type) {
          case OutputType.Vibrate:
            motors++
            functions.push(motors > 1 ? `Vibrate${motors}` : 'Vibrate')
            break
          case OutputType.Rotate:
            secondary.rotate = true
            functions.push('Rotate')
            break
          case OutputType.Oscillate:
            secondary.thrust = true
            functions.push('Oscillate')
            break
          case OutputType.Constrict:
          case OutputType.Inflate:
            secondary.air = true
            secondary.pump = true
            functions.push(String(type))
            break
          case OutputType.Position:
            secondary.thrust = true
            functions.push('Position')
            break
          default:
            functions.push(String(type))
        }
      }

      if (d.hasOutput(OutputType.Vibrate)) pushType(OutputType.Vibrate)
      if (d.hasOutput(OutputType.Rotate)) pushType(OutputType.Rotate)
      if (d.hasOutput(OutputType.Oscillate)) pushType(OutputType.Oscillate)
      if (d.hasOutput(OutputType.Constrict)) pushType(OutputType.Constrict)
      if (d.hasOutput(OutputType.Inflate)) pushType(OutputType.Inflate)
      if (d.hasOutput(OutputType.Position)) pushType(OutputType.Position)

      for (const f of d.features.values()) {
        for (const type of f.outputs.keys()) {
          pushType(type)
        }
      }

      return {
        id: String(d.index),
        name: d.displayName || d.name,
        toyType: d.name,
        connected: true,
        status: 'online',
        motors: Math.max(1, motors || 1),
        functions: [...new Set(functions)],
        secondary,
        extra: {},
        source: 'intiface' as const,
      }
    })
}
