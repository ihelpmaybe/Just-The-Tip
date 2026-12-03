/** LAN scan and Local IP probes. */
import os from 'node:os'
import { DISCOVER_CONCURRENCY, DISCOVER_TIMEOUT_MS } from './constants.ts'
import { candidateEndpoints, candidateEndpointsRemote } from './endpoints.ts'
import { isPrivateIpv4, looksLikeConnectPayload, requestJson } from './http.ts'
import type { ToyRow } from './toys.ts'
import { getToys } from './session.ts'

export function lanConnectScanHosts(): string[] {
  const nets = os.networkInterfaces()
  const prefixes: string[] = []
  const own: string[] = []
  for (const addrs of Object.values(nets)) {
    for (const a of addrs || []) {
      const family = String(a.family)
      if (family !== 'IPv4' && family !== '4') continue
      if (a.internal) continue
      const ip = a.address
      if (ip.startsWith('169.254.')) continue
      if (!isPrivateIpv4(ip)) continue
      own.push(ip)
      const parts = ip.split('.')
      const prefix = `${parts[0]}.${parts[1]}.${parts[2]}`
      if (!prefixes.includes(prefix)) prefixes.push(prefix)
    }
  }

  const hosts: string[] = []
  const seen = new Set<string>()
  const add = (ip: string) => {
    if (seen.has(ip)) return
    seen.add(ip)
    hosts.push(ip)
  }
  // Connect on this PC advertises the LAN address, not 127.0.0.1
  for (const ip of own) add(ip)
  for (const prefix of prefixes) add(`${prefix}.1`)
  for (const prefix of prefixes.slice(0, 3)) {
    for (let i = 1; i <= 254; i++) add(`${prefix}.${i}`)
  }
  return hosts
}

async function pingConnectHttp(host: string, timeoutMs: number): Promise<boolean> {
  const base = `http://${host}:20010`
  try {
    const res = await requestJson(base, '/command', {
      method: 'POST',
      body: JSON.stringify({ command: 'GetToys', apiVer: 1 }),
      timeoutMs,
    })
    if (res.status < 200 || res.status >= 300) return false
    return looksLikeConnectPayload(res.data)
  } catch {
    return false
  }
}

export type DiscoverConnectResult = {
  ok: boolean
  localIp?: string
  base?: string
  error?: string
  scanned?: number
}

/** Scan private /24s on HTTP :20010 GetToys. Empty IP on Connect should call this. */
export async function discoverConnect(): Promise<DiscoverConnectResult> {
  const hosts = lanConnectScanHosts()
  if (!hosts.length) {
    return {
      ok: false,
      scanned: 0,
      error:
        'No Wi‑Fi/LAN on this PC — join the same network as Lovense Connect, then paste the Local IP it shows',
    }
  }

  let found: string | null = null
  let scanned = 0
  for (let i = 0; i < hosts.length && !found; i += DISCOVER_CONCURRENCY) {
    const batch = hosts.slice(i, i + DISCOVER_CONCURRENCY)
    scanned += batch.length
    const hits = await Promise.all(
      batch.map(async (host) =>
        (await pingConnectHttp(host, DISCOVER_TIMEOUT_MS)) ? host : null,
      ),
    )
    found = hits.find((h): h is string => Boolean(h)) || null
  }

  if (!found) {
    return {
      ok: false,
      scanned,
      error:
        'No Lovense Connect on this Wi‑Fi. Open Connect on the phone or PC, then paste the Local IP it shows',
    }
  }

  return {
    ok: true,
    localIp: found,
    base: `http://${found}:20010`,
    scanned,
  }
}

export async function probeLocalIp(raw: string): Promise<{
  ok: boolean
  base?: string
  list?: ToyRow[]
  detail?: string
  error?: string
  tried?: string[]
}> {
  const tried: string[] = []
  const errs: string[] = []
  for (const ep of candidateEndpoints(raw)) {
    tried.push(ep.base)
    try {
      const { list } = await getToys(ep.base)
      const online = list.filter((t) => t.connected)
      const labels = (online.length ? online : list).map((t) => t.name)
      return {
        ok: true,
        base: ep.base,
        list,
        tried,
        detail:
          list.length === 0
            ? `Connect reached @ ${ep.base} · no toys paired`
            : `ok @ ${ep.base} · ${online.length || list.length} toy(s): ${labels.join(', ')}`,
      }
    } catch (e) {
      errs.push(`${ep.base}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return {
    ok: false,
    tried,
    error:
      errs.slice(0, 4).join(' | ') ||
      'No Local IP to try — paste host like 192.168.1.20 or Connect Local IP',
  }
}

/** Remote Game Mode probe — skips empty :20010 hits and keeps trying SSL. */
export async function probeLocalIpRemote(raw: string): Promise<{
  ok: boolean
  base?: string
  list?: ToyRow[]
  detail?: string
  error?: string
  tried?: string[]
}> {
  const tried: string[] = []
  const errs: string[] = []
  let emptyHit: { base: string; list: ToyRow[] } | null = null

  for (const ep of candidateEndpointsRemote(raw)) {
    tried.push(ep.base)
    try {
      const { list } = await getToys(ep.base)
      if (!list.length) {
        if (!emptyHit) emptyHit = { base: ep.base, list }
        continue
      }
      const online = list.filter((t) => t.connected)
      const labels = (online.length ? online : list).map((t) => t.name)
      return {
        ok: true,
        base: ep.base,
        list,
        tried,
        detail: `ok @ ${ep.base} · ${online.length || list.length} toy(s): ${labels.join(', ')}`,
      }
    } catch (e) {
      errs.push(`${ep.base}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  if (emptyHit) {
    return {
      ok: true,
      base: emptyHit.base,
      list: emptyHit.list,
      tried,
      detail: `Remote reached @ ${emptyHit.base} · no toys paired`,
    }
  }

  return {
    ok: false,
    tried,
    error:
      errs.slice(0, 4).join(' | ') ||
      'No Local IP to try — paste Remote Game Mode Local IP (Enable LAN)',
  }
}
