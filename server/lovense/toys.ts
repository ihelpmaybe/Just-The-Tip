/**
 * GetToys normalization and motor inference.
 */
export type ToySecondary = {
  rotate: boolean
  air: boolean
  pump: boolean
  /** Linear thrust / thrusting channel (e.g. Solace) */
  thrust: boolean
}

/** Full per-toy snapshot from Connect GetToys (plus inferred fields). */
export type ToyRow = {
  id: string
  name: string
  nickName: string
  toyType: string
  connected: boolean
  status: string
  battery: number | null
  motors: number
  functions: string[]
  secondary: ToySecondary
  /** Every other field Connect returned (JSON-safe scalars / stringified). */
  extra: Record<string, string | number | boolean | null>
  /** Present when Connect (or external lovense-connect-emulator) reports live Function state. */
  liveLevel?: number | null
  liveAction?: string | null
  /**
   * 1-based motors to drive (e.g. [1] or [2] or [1,2]).
   * Omit / empty = all motors. Only used when sending Function.
   */
  motorMask?: number[]
  /**
   * Per-motor 0–20 levels (index 0 = M1) when a pattern runs a different lane
   * on each motor. Overrides the single level for vibration channels.
   */
  motorLevels?: number[]
  /**
   * Pattern channel focus for tip/test play.
   * `rotate` / `thrust` / `air` → specialty-only (e.g. Nora head, not shaft vibe).
   * `vibe` → motors only (no secondaries). Omit/`full` → every channel.
   */
  driveAxis?: 'full' | 'vibe' | 'rotate' | 'air' | 'thrust'
}

const MULTI_MOTOR_HINT =
  /gemini|edge|flexer|gravity|gravstar|lapis|solace|diamo|dolce|exomoon|mission|gush|ridge|tenera|hyphy|vulse|ferri|osci|amaze|domi\s*2|lush\s*2|hush\s*2|max\s*2|clamp|clamps|nipple|panty|bloom|twin|dual|n0104/i

const KNOWN_KEYS = new Set([
  'id',
  'toyId',
  'toy',
  'status',
  'connected',
  'nickName',
  'nickname',
  'name',
  'toyName',
  'toyType',
  'type',
  'battery',
  'batteryLevel',
  'f',
  'function',
  'functions',
  'features',
  'fullFunction',
  'fullFeatures',
  'supportFunction',
  'vibrationMotors',
  'vibeMotors',
  'motorCount',
  'motors',
  'vMotors',
])

function featureBlob(t: Record<string, unknown>): string {
  return [
    t.f,
    t.function,
    t.functions,
    t.features,
    t.fullFunction,
    t.fullFeatures,
    t.supportFunction,
  ]
    .map((x) =>
      x == null ? '' : typeof x === 'string' ? x : JSON.stringify(x),
    )
    .join(' ')
}

function extractFunctions(t: Record<string, unknown>): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const add = (s: string) => {
    const v = s.trim()
    if (!v || seen.has(v.toLowerCase())) return
    seen.add(v.toLowerCase())
    out.push(v)
  }

  for (const key of [
    'f',
    'function',
    'functions',
    'features',
    'fullFunction',
    'fullFeatures',
    'supportFunction',
  ]) {
    const val = t[key]
    if (val == null) continue
    if (typeof val === 'string') {
      for (const part of val.split(/[,;|]+/)) add(part)
      continue
    }
    if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === 'string') add(item)
        else if (item && typeof item === 'object') {
          const o = item as Record<string, unknown>
          add(String(o.name || o.type || o.function || JSON.stringify(item)))
        }
      }
      continue
    }
    if (typeof val === 'object') {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (v === true || v === 1 || v === '1') add(k)
        else if (typeof v === 'string' && v) add(`${k}:${v}`)
        else if (v != null && typeof v !== 'object') add(`${k}:${String(v)}`)
        else add(k)
      }
    }
  }
  return out
}

function inferMotors(t: Record<string, unknown>, name: string, toyType: string): number {
  for (const key of [
    'vibrationMotors',
    'vibeMotors',
    'motorCount',
    'motors',
    'vMotors',
  ]) {
    if (t[key] != null && Number(t[key]) >= 1) {
      return Math.min(3, Math.max(1, Math.round(Number(t[key]))))
    }
  }
  const blob = featureBlob(t).toLowerCase()
  if (blob) {
    if (/vibrate3|v3:/.test(blob) || (blob.match(/vibrate\d/g) || []).length >= 3) {
      return 3
    }
    const dual =
      (/vibrate1|v1:/.test(blob) && /vibrate2|v2:/.test(blob)) ||
      (blob.match(/vibrate\d/g) || []).length >= 2
    if (dual) return 2
    // Explicit feature string without multi numbering → single vibe + secondaries
    if (/vibrate|rotate|air|thrust|pump/.test(blob)) {
      // gemini clamps always two vibrators even if `f` is a short string
      if (/gemini|edge|dolce|lapis|magnet|clamp|twin|dual|n0104/.test(`${toyType} ${name}`.toLowerCase())) {
        return 2
      }
      return 1
    }
  }
  const label = `${toyType} ${name}`
  if (MULTI_MOTOR_HINT.test(label)) {
    if (/\bmax\b/i.test(label)) return 1
    if (/\bnora\b/i.test(label)) return 1
    if (/\bsolace\b/i.test(label) && !/pro/i.test(label)) return 1
    return 2
  }
  return 1
}

function inferSecondary(
  t: Record<string, unknown>,
  name: string,
  toyType: string,
): ToySecondary {
  const label =
    `${toyType} ${name} ${featureBlob(t)}`.toLowerCase()
  return {
    rotate: /rotate|\bnora\b/.test(label),
    air: /\bair\b|pump|suction|\bmax\b/.test(label),
    pump: /pump|suction/.test(label),
    // Solace-class linear thrust (and explicit "thrust" feature strings)
    thrust: /thrust|\bsolace\b/.test(label),
  }
}

function scalarExtra(
  t: Record<string, unknown>,
): Record<string, string | number | boolean | null> {
  const extra: Record<string, string | number | boolean | null> = {}
  for (const [k, v] of Object.entries(t)) {
    if (KNOWN_KEYS.has(k)) continue
    if (v == null) {
      extra[k] = null
      continue
    }
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      extra[k] = v
      continue
    }
    try {
      extra[k] = JSON.stringify(v)
    } catch {
      extra[k] = String(v)
    }
  }
  return extra
}

export function normalizeToys(raw: unknown): ToyRow[] {
  if (!raw || typeof raw !== 'object') return []
  const root = raw as { data?: unknown; toys?: unknown }
  let data: unknown = root.data != null ? root.data : raw

  // Standard API wraps toys under data.toys (often a JSON string).
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const bag = data as Record<string, unknown>
    if (bag.toys != null) {
      let toys: unknown = bag.toys
      if (typeof toys === 'string') {
        try {
          toys = JSON.parse(toys)
        } catch {
          toys = null
        }
      }
      if (toys && typeof toys === 'object') data = toys
    }
  } else if (root.toys != null) {
    let toys: unknown = root.toys
    if (typeof toys === 'string') {
      try {
        toys = JSON.parse(toys)
      } catch {
        toys = null
      }
    }
    if (toys && typeof toys === 'object') data = toys
  }

  const entries: Array<Record<string, unknown>> = []
  if (Array.isArray(data)) {
    for (const v of data) {
      if (v && typeof v === 'object') entries.push(v as Record<string, unknown>)
    }
  } else if (data && typeof data === 'object') {
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      if (v && typeof v === 'object') {
        entries.push({ id: (v as { id?: string }).id || k, ...(v as object) })
      }
    }
  }
  return entries
    .map((t) => {
      const id = String(t.id || t.toyId || t.toy || '').trim()
      if (!id) return null
      const statusRaw = t.status
      const status = statusRaw == null ? '' : String(statusRaw)
      const connected =
        statusRaw === 1 ||
        statusRaw === '1' ||
        statusRaw === true ||
        t.connected === true ||
        ['on', 'online'].includes(status.toLowerCase())
      const nickName = String(t.nickName || t.nickname || '').trim()
      const toyType = String(t.toyType || t.type || '').trim()
      const name =
        nickName ||
        String(t.name || t.toyName || '').trim() ||
        toyType ||
        'toy'
      let battery: number | null = null
      if (t.battery != null && Number.isFinite(Number(t.battery))) {
        battery = Number(t.battery)
      } else       if (t.batteryLevel != null && Number.isFinite(Number(t.batteryLevel))) {
        battery = Number(t.batteryLevel)
      }
      let liveLevel: number | null = null
      let liveAction: string | null = null
      const emu = t._emu
      if (emu && typeof emu === 'object') {
        const e = emu as Record<string, unknown>
        if (e.level != null && Number.isFinite(Number(e.level))) {
          liveLevel = Number(e.level)
        }
        if (e.action != null) liveAction = String(e.action)
      }
      return {
        id,
        name,
        nickName,
        toyType: toyType || 'lovense',
        connected,
        status: status || (connected ? 'online' : 'offline'),
        battery,
        motors: inferMotors(t, name, toyType),
        functions: extractFunctions(t),
        secondary: inferSecondary(t, name, toyType),
        extra: scalarExtra(t),
        liveLevel,
        liveAction,
      } satisfies ToyRow
    })
    .filter((t): t is ToyRow => t != null)
}
