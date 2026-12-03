/** GetToys, channel tests, vibrate/stop orchestration. */
import { buildAction, buildChannelAction, buildStop, lovenseTimeSec } from './actions.ts'
import { lovenseCommand } from './http.ts'
import type { ToyRow } from './toys.ts'
import { normalizeToys } from './toys.ts'

export async function getToys(base: string): Promise<{ raw: unknown; list: ToyRow[] }> {
  const raw = await lovenseCommand(base, { command: 'GetToys' })
  return { raw, list: normalizeToys(raw) }
}

export async function channelTestOnBase(
  base: string,
  channel: string,
  intensity020: number,
  durationSec: number,
  toys: ToyRow[] = [],
  toyId?: string,
): Promise<{ ok: boolean; action: string; toys: string[] }> {
  const level = Math.max(0, Math.min(20, Math.round(intensity020)))
  const t = lovenseTimeSec(
    Number.isFinite(durationSec) ? durationSec : 3,
  )
  if (level <= 0) {
    await stopOnBase(base, toys)
    return { ok: true, action: 'Stop', toys: [] }
  }

  let list = toys
  if (!list.length) {
    try {
      list = (await getToys(base)).list
    } catch {
      list = []
    }
  }
  if (toyId) {
    list = list.filter((x) => x.id === toyId)
    if (!list.length) {
      // still send targeted command even if inventory stale
      list = [
        {
          id: toyId,
          name: toyId,
          nickName: '',
          toyType: '',
          connected: true,
          status: 'online',
          battery: null,
          motors: 2,
          functions: [],
          secondary: { rotate: false, air: false, pump: false, thrust: false },
          extra: {},
        },
      ]
    }
  }

  const online = list.filter((x) => x.connected)
  const pool = online.length ? online : list
  if (!pool.length) {
    const action = buildChannelAction(channel, level, 2)
    await lovenseCommand(base, {
      command: 'Function',
      action,
      timeSec: t,
      stopPrevious: 1,
    })
    return { ok: true, action, toys: [] }
  }

  const actionsUsed: string[] = []
  for (const toy of pool) {
    if (!toy.id) continue
    let motors = Math.max(1, toy.motors || 1)
    const label = `${toy.toyType} ${toy.name}`.toLowerCase()
    if (/gemini|edge|dolce|lapis|magnet|clamp|twin|dual/.test(label)) {
      motors = Math.max(motors, 2)
    }
    const action = buildChannelAction(channel, level, motors)
    actionsUsed.push(action)
    await lovenseCommand(base, {
      command: 'Function',
      action,
      timeSec: t,
      // Targeted channel test — don't cascade stopPrevious onto other toys
      stopPrevious: 0,
      toy: toy.id,
    })
  }
  if (!actionsUsed.length) {
    throw new Error('No toy id for channel test')
  }
  return {
    ok: true,
    action: actionsUsed.join(' | '),
    toys: pool.map((x) => x.name || x.id),
  }
}

export async function vibrateOnBase(
  base: string,
  intensity020: number,
  durationSec: number,
  toys: ToyRow[] = [],
): Promise<{ ok: boolean; action: string; toys: string[] }> {
  const level = Math.max(0, Math.min(20, Math.round(intensity020)))
  // Pattern steps are often <1s; use 0 (indefinite) so Connect keeps motors on until Stop.
  const t = lovenseTimeSec(
    Number.isFinite(durationSec) ? durationSec : 3,
  )
  // Caller passed an explicit toy list (session target) — never fall back to all-device broadcast
  const targeted = toys.length > 0
  if (level <= 0) {
    await stopOnBase(base, toys)
    return { ok: true, action: 'Stop', toys: [] }
  }

  let list = toys
  if (!list.length) {
    try {
      list = (await getToys(base)).list
    } catch {
      list = []
    }
  }

  const online = list.filter((x) => x.connected)
  const pool = online.length ? online : list
  const errors: string[] = []
  const actionsUsed = new Set<string>()

  async function sendFunction(
    action: string,
    toyId?: string,
  ): Promise<void> {
    actionsUsed.add(action)
    const stopPrevious = toyId ? 0 : 1
    // #region agent log
    try {
      const { agentLog } = await import('./debugSessionLog.ts')
      agentLog(
        'lovense-node.ts:sendFunction',
        'bridge_function',
        {
          action: String(action).slice(0, 100),
          toyId: toyId || null,
          timeSec: t,
          stopPrevious,
          poolSize: pool.length,
          targeted,
        },
        !toyId ? 'H-A' : 'H-C',
      )
    } catch {
      /* ignore */
    }
    // #endregion
    await lovenseCommand(base, {
      command: 'Function',
      action,
      timeSec: t,
      // With a toy id: stopPrevious:0 avoids Connect flashing/stopping OTHER toys
      // (Gemini LED blink during a Nora-only rotate tip).
      stopPrevious,
      ...(toyId ? { toy: toyId } : {}),
    })
  }

  // Prefer multi-channel build first, then simpler fallbacks (mask-aware when given).
  // Specialty axes must not fall through to Vibrate-only — that is what silenced Nora rotate tips.
  const actionCandidates = (toy?: ToyRow): string[] => {
    const axis = toy?.driveAxis || 'full'
    if (axis === 'rotate') {
      return [
        buildAction(level, toy || { motors: 1, driveAxis: 'rotate' } as ToyRow),
        `Rotate:${level}`,
      ]
    }
    if (axis === 'thrust') {
      return [
        buildAction(level, toy || { motors: 1, driveAxis: 'thrust' } as ToyRow),
        `Thrusting:${level}`,
      ]
    }
    if (axis === 'air') {
      return [buildAction(level, toy || { motors: 1, driveAxis: 'air' } as ToyRow)]
    }

    const multi = toy
      ? buildAction(level, toy)
      : buildAction(level, 2)
    const mask = toy?.motorMask
    const only =
      mask && mask.length === 1
        ? Math.round(Number(mask[0]))
        : 0
    const list = [multi]
    const lanes = toy?.motorLevels
    if (lanes?.length && level > 0) {
      const lane = (m: number) =>
        Math.max(0, Math.min(20, Math.round(Number(lanes[m - 1]) || 0)))
      list.push(`Vibrate1:${lane(1)},Vibrate2:${lane(2)}`)
      return list.filter((a, i, arr) => arr.indexOf(a) === i)
    }
    if (only === 1) {
      list.push(`Vibrate1:${level},Vibrate2:0`, `Vibrate1:${level}`)
    } else if (only === 2) {
      list.push(`Vibrate1:0,Vibrate2:${level}`, `Vibrate2:${level}`)
    } else {
      list.push(
        `Vibrate1:${level},Vibrate2:${level}`,
        `Vibrate:${level}`,
        `All:${level}`,
      )
    }
    return list.filter((a, i, arr) => arr.indexOf(a) === i)
  }

  if (!pool.length) {
    // Untargeted inventory-empty path only — never used when a session toy list was passed empty intentionally
    if (targeted) {
      throw new Error('Target toy offline or missing from Connect inventory')
    }
    let ok = false
    for (const action of actionCandidates()) {
      try {
        await sendFunction(action)
        ok = true
        break
      } catch (e) {
        errors.push(e instanceof Error ? e.message : String(e))
      }
    }
    if (!ok) {
      throw new Error(errors.join('; ') || 'vibrate failed')
    }
    return { ok: true, action: [...actionsUsed].join(' | '), toys: [] }
  }

  for (const toy of pool) {
    let toyOk = false
    let lastErr = ''
    if (!toy.id) {
      errors.push(`${toy.name || 'toy'}: missing id — refusing all-device broadcast`)
      continue
    }
    for (const action of actionCandidates(toy)) {
      try {
        await sendFunction(action, toy.id)
        toyOk = true
        break
      } catch (e) {
        lastErr = e instanceof Error ? e.message : String(e)
      }
    }
    if (!toyOk) {
      errors.push(`${toy.name || toy.id}: ${lastErr || 'vibrate failed'}`)
    }
  }

  // Broadcast vibe hits EVERY paired toy (Gemini LED on Nora-only tips). Never do it
  // when the app passed an explicit target list.
  if (!targeted && errors.length >= pool.length) {
    try {
      await sendFunction(`Vibrate:${level}`)
      errors.length = 0
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e))
    }
  }
  if (errors.length && errors.length >= Math.max(1, pool.length || 1)) {
    throw new Error(errors.join('; ') || 'vibrate failed')
  }
  return {
    ok: true,
    action: [...actionsUsed].join(' | ') || buildAction(level, 1),
    toys: pool.map((x) => x.name || x.id),
  }
}

export async function stopOnBase(base: string, toys: ToyRow[] = []) {
  let list = toys
  if (!list.length) {
    try {
      list = (await getToys(base)).list
    } catch {
      list = []
    }
  }
  const online = list.filter((x) => x.connected)
  const pool = online.length ? online : list
  if (!pool.length) {
    // No inventory: must broadcast stop (caller already chose all toys)
    try {
      await lovenseCommand(base, {
        command: 'Function',
        action: 'Stop',
        timeSec: 0,
        stopPrevious: 1,
      })
    } catch {
      /* ignore */
    }
    return
  }

  for (const toy of pool) {
    if (!toy.id) continue
    // Session-scoped stop only — timeSec 0 + Stop (timeSec 1 zero-spams → LED flash peers).
    try {
      await lovenseCommand(base, {
        command: 'Function',
        action: 'Stop',
        timeSec: 0,
        stopPrevious: 0,
        toy: toy.id,
      })
    } catch {
      try {
        await lovenseCommand(base, {
          command: 'Function',
          action: buildStop(toy),
          timeSec: 0,
          stopPrevious: 0,
          toy: toy.id,
        })
      } catch {
        /* ignore */
      }
    }
  }
}
