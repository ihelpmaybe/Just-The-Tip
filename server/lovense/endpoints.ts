/**
 * Parse Local IP / Remote Game Mode paste into Connect endpoints.
 */
export function stripLocalIpLabel(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^Local\s*IP:\s*/i, '')
    .replace(/\/GetToys\/?$/i, '')
    .replace(/\/+$/, '')
}

export function fixPort(port: string | number): number {
  const p = String(port)
  // Connect’s box often drops a zero: 3010 → 30010, 2001 → 20010
  if (p === '3001' || p === '3010') return 30010
  if (p === '2001' || p === '2010') return 20010
  const n = Number(p)
  return Number.isFinite(n) && n > 0 ? n : 20010
}

export function dashedHostToIp(hostname: string): string | null {
  const m = String(hostname).match(
    /^(\d{1,3})-(\d{1,3})-(\d{1,3})-(\d{1,3})\.lovense\.club$/i,
  )
  return m ? `${m[1]}.${m[2]}.${m[3]}.${m[4]}` : null
}

export type LovenseEndpoint = {
  base: string
  host: string
  port: number
  https: boolean
}

/** Parse Connect Local IP paste or bare host[:port] into endpoints to try. */
export function candidateEndpoints(raw: string): LovenseEndpoint[] {
  let s = stripLocalIpLabel(raw)
  const ipLine = s.match(/Local\s*IP\s*:?\s*(\S+)/i)
  if (ipLine) s = stripLocalIpLabel(ipLine[1])
  else s = stripLocalIpLabel(s.split(/\r?\n/)[0] || s)
  s = s.replace(/APPID\s*:?\s*[A-Za-z0-9_-]+/gi, '').trim()
  const out: LovenseEndpoint[] = []
  const add = (host: string, port: number, useHttps: boolean) => {
    const base = `${useHttps ? 'https' : 'http'}://${host}:${port}`
    if (!out.some((e) => e.base === base)) {
      out.push({ base, host, port, https: useHttps })
    }
  }

  if (!s) return out

  let host = ''
  let port = 20010
  let httpsFlag = false

  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s)
      host = u.hostname
      port = fixPort(u.port || (u.protocol === 'https:' ? 30010 : 20010))
      httpsFlag = u.protocol === 'https:'
    } catch {
      return out
    }
  } else {
    const m = s.match(/^([^:/]+)(?::(\d+))?/)
    if (!m) return out
    host = m[1]
    port = fixPort(m[2] || 20010)
    httpsFlag = port === 30010 || host.includes('lovense.club')
  }

  const ip = dashedHostToIp(host) || (/^\d+\.\d+\.\d+\.\d+$/.test(host) ? host : null)

  // Prefer Standard API HTTPS (Remote / PC) before legacy LAN HTTP probes
  if (ip) {
    add(`${ip.replace(/\./g, '-')}.lovense.club`, 30010, true)
    add(ip, 20010, false)
    add(ip, 30010, false)
  }
  add(host, port, httpsFlag)
  if (port === 3001) add(host.includes('lovense') ? host : host, 30010, true)

  return out
}

/**
 * Remote Game Mode endpoints — SSL-first, skip empty HTTP :20010 as a dead end.
 * Kept separate so Connect (`candidateEndpoints`) stays unchanged.
 */
export function candidateEndpointsRemote(raw: string): LovenseEndpoint[] {
  let s = stripLocalIpLabel(raw)
  const ipLine = s.match(/Local\s*IP\s*:?\s*(\S+)/i)
  if (ipLine) s = stripLocalIpLabel(ipLine[1])
  else s = stripLocalIpLabel(s.split(/\r?\n/)[0] || s)
  s = s.replace(/APPID\s*:?\s*[A-Za-z0-9_-]+/gi, '').trim()
  const out: LovenseEndpoint[] = []
  const add = (host: string, port: number, useHttps: boolean) => {
    const base = `${useHttps ? 'https' : 'http'}://${host}:${port}`
    if (!out.some((e) => e.base === base)) {
      out.push({ base, host, port, https: useHttps })
    }
  }

  if (!s) return out

  let host = ''
  let port = 30010
  let httpsFlag = true

  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s)
      host = u.hostname
      port = fixPort(u.port || (u.protocol === 'https:' ? 30010 : 20010))
      httpsFlag = u.protocol === 'https:'
    } catch {
      return out
    }
  } else {
    const m = s.match(/^([^:/]+)(?::(\d+))?/)
    if (!m) return out
    host = m[1]
    port = fixPort(m[2] || 30010)
    httpsFlag = port !== 20010 || host.includes('lovense.club')
  }

  const ip = dashedHostToIp(host) || (/^\d+\.\d+\.\d+\.\d+$/.test(host) ? host : null)

  if (ip) {
    add(`${ip.replace(/\./g, '-')}.lovense.club`, 30010, true)
    add(ip, 30010, true)
    add(ip, 30010, false)
    add(ip, 20010, false)
  }
  add(host, port, httpsFlag)

  return out
}
