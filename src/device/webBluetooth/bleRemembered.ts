/**
 * Direct Lovense Web Bluetooth for desktop browsers.
 * ASCII UART (same protocol as Lovense BLE UART toys).
 *
 * Web Bluetooth only exposes services listed at requestDevice time.
 * Buttplug recommends gen1 + gen2 + 32 gen‑3 variants (34 total).
 * @see https://buttplug.io/stpihkal/protocols/lovense/
 */

import { extractMacAddress } from './bleEnv'

export const rememberedKey = 'pulsefans.ble.remembered.v3'
export const rememberedKeyLegacy = [
  'pulsefans.ble.remembered.v2',
  'pulsefans.ble.remembered.v1',
] as const

export function loadRememberedToys(): {
    name: string
    mac: string
    tag: string
    id: string
    service?: string
  }[] {
    try {
      const keys = [
        rememberedKey,
        ...rememberedKeyLegacy,
      ]
      let best: {
        name: string
        mac: string
        tag: string
        id: string
        service?: string
      }[] = []
      for (const key of keys) {
        const raw = localStorage.getItem(key)
        if (!raw) continue
        const parsed = JSON.parse(raw) as unknown
        if (!Array.isArray(parsed) || !parsed.length) continue
        const out: {
          name: string
          mac: string
          tag: string
          id: string
          service?: string
        }[] = []
        for (const row of parsed) {
          if (typeof row === 'string' && row.trim()) {
            out.push({
              name: row.trim().slice(0, 48),
              mac: '',
              tag: '',
              id: '',
            })
            continue
          }
          if (!row || typeof row !== 'object') continue
          const r = row as Record<string, unknown>
          const name =
            typeof r.name === 'string' ? r.name.trim().slice(0, 48) : ''
          if (!name) continue
          const id = typeof r.id === 'string' ? r.id.trim().slice(0, 64) : ''
          const mac =
            typeof r.mac === 'string'
              ? r.mac.trim().toUpperCase()
              : extractMacAddress(String(r.mac || '')) || ''
          const tag =
            typeof r.tag === 'string'
              ? r.tag.trim().toUpperCase().slice(0, 8)
              : mac
                ? mac.replace(/[^0-9A-F]/gi, '').slice(-4).toUpperCase()
                : ''
          const service =
            typeof r.service === 'string' && r.service.includes('-')
              ? r.service.trim().toLowerCase().slice(0, 64)
              : ''
          out.push({ name, mac, tag, id, ...(service ? { service } : {}) })
        }
        const cleaned = dedupeRemembered(out)
        if (cleaned.length > best.length) best = cleaned
      }
      return best.slice(0, 12)
    } catch {
      return []
    }
  }

  /** Collapse the duplicate Nora/Domi spam from older builds. */
export function dedupeRemembered(
    list: { name: string; mac: string; tag: string; id: string; service?: string }[],
  ): { name: string; mac: string; tag: string; id: string; service?: string }[] {
    type Row = {
      name: string
      mac: string
      tag: string
      id: string
      service?: string
    }
    const merge = (a: Row, b: Row): Row => ({
      name: a.name || b.name,
      mac: a.mac || b.mac,
      tag: a.tag || b.tag,
      id: a.id || b.id,
      service: a.service || b.service,
    })
    const byId = new Map<string, Row>()
    const rest: Row[] = []
    for (const toy of list) {
      if (toy.id) {
        const prev = byId.get(toy.id)
        byId.set(toy.id, prev ? merge(prev, toy) : toy)
      } else {
        rest.push(toy)
      }
    }
    const byMac = new Map<string, Row>()
    const out: Row[] = []
    const take = (toy: Row) => {
      if (toy.mac) {
        const prev = byMac.get(toy.mac)
        if (prev) {
          const i = out.indexOf(prev)
          const next = merge(prev, toy)
          byMac.set(toy.mac, next)
          if (i >= 0) out[i] = next
          return
        }
        byMac.set(toy.mac, toy)
      }
      const nameKey = toy.name.toLowerCase()
      if (
        !toy.mac &&
        !toy.id &&
        out.some(
          (t) =>
            !t.mac &&
            !t.id &&
            t.name.toLowerCase() === nameKey &&
            (t.tag || '') === (toy.tag || ''),
        )
      ) {
        return
      }
      out.push(toy)
    }
    for (const toy of byId.values()) take(toy)
    for (const toy of rest) take(toy)
    return out
  }

export function loadRememberedNames(): string[] {
    return loadRememberedToys().map((t) =>
      t.tag ? `${t.name} ${t.tag}` : t.name,
    )
  }
export function clearRemembered() {
    try {
      localStorage.removeItem(rememberedKey)
      for (const key of rememberedKeyLegacy) {
        localStorage.removeItem(key)
      }
    } catch {
      /* ignore */
    }
  }
