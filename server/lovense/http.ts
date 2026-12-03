/** JSON HTTP to Lovense Connect Standard API. */
import http from 'node:http'
import https from 'node:https'
import { DEFAULT_TIMEOUT_MS } from './constants.ts'

export function requestJson(
  base: string,
  pathWithQuery: string,
  init: { method?: string; body?: string; timeoutMs?: number } = {},
): Promise<{ status: number; data: unknown; text: string }> {
  return new Promise((resolve, reject) => {
    const url = new URL(
      pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`,
      base.endsWith('/') ? base : `${base}/`,
    )
    const lib = url.protocol === 'https:' ? https : http
    const method = init.method || 'GET'
    const timeoutMs = init.timeoutMs ?? DEFAULT_TIMEOUT_MS
    const headers: Record<string, string | number> = {
      Accept: 'application/json, text/plain, */*',
      'User-Agent': 'JustTheTip/1.0',
      'X-platform': 'just-the-tip',
    }
    if (init.body) {
      headers['Content-Type'] = 'application/json'
      headers['Content-Length'] = Buffer.byteLength(init.body)
    }

    let settled = false
    let killer: ReturnType<typeof setTimeout> | undefined
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      if (killer) clearTimeout(killer)
      fn()
    }

    const req = lib.request(
      url,
      {
        method,
        headers,
        rejectUnauthorized: false,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)))
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8')
          let data: unknown = text
          try {
            data = JSON.parse(text)
          } catch {
            /* plain */
          }
          finish(() =>
            resolve({ status: res.statusCode || 0, data, text }),
          )
        })
      },
    )

    killer = setTimeout(() => {
      req.destroy()
      finish(() => reject(new Error(`timeout ${timeoutMs}ms ${url}`)))
    }, timeoutMs)

    req.on('timeout', () => {
      req.destroy()
      finish(() => reject(new Error(`timeout ${timeoutMs}ms ${url}`)))
    })
    req.on('error', (e) => finish(() => reject(e)))
    if (init.body) req.write(init.body)
    req.end()
  })
}

export function looksLikeConnectPayload(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false
  const o = data as Record<string, unknown>
  const code = o.code
  if (code === 200 || code === 0 || code === '200' || code === '0') return true
  if (typeof o.type === 'string' && /^(ok|success)$/i.test(o.type.trim())) {
    return true
  }
  if (o.data != null && typeof o.data === 'object') return true
  if (o.toys != null && typeof o.toys === 'object') return true
  return false
}


export function isPrivateIpv4(ip: string): boolean {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (!m) return false
  const a = Number(m[1])
  const b = Number(m[2])
  if (a === 10) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  return false
}

export async function lovenseGet(
  base: string,
  path: string,
  query: Record<string, string | number> = {},
): Promise<unknown> {
  const u = new URL(path.startsWith('/') ? path : `/${path}`, base + '/')
  for (const [k, v] of Object.entries(query)) {
    if (v != null && v !== '') u.searchParams.set(k, String(v))
  }
  const pathQ = u.pathname + u.search
  const res = await requestJson(base, pathQ)
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`GET ${pathQ} HTTP ${res.status}: ${res.text.slice(0, 160)}`)
  }
  return res.data
}

export async function lovenseCommand(
  base: string,
  body: Record<string, unknown>,
): Promise<unknown> {
  const payload = JSON.stringify({ apiVer: 1, ...body })
  const res = await requestJson(base, '/command', {
    method: 'POST',
    body: payload,
  })
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`POST /command HTTP ${res.status}: ${res.text.slice(0, 160)}`)
  }
  assertLovensePayload(res.data, 'POST /command')
  return res.data
}

/** Connect sometimes returns HTTP 200 with a non-OK code in the body. */
function assertLovensePayload(data: unknown, where: string) {
  if (data == null || typeof data !== 'object') return
  const o = data as Record<string, unknown>
  if (o.code == null && o.type == null && o.result == null) return
  const code = o.code != null ? Number(o.code) : null
  // 200 / 0 = success across Connect versions
  if (code != null && Number.isFinite(code) && code !== 200 && code !== 0) {
    const detail =
      String(o.message || o.type || o.msg || '').trim() || `code ${code}`
    throw new Error(`Lovense ${where}: ${detail}`)
  }
  if (typeof o.type === 'string') {
    const t = o.type.toUpperCase()
    if (t && t !== 'OK' && t !== 'SUCCESS' && !t.includes('OK')) {
      // Only fail clear error types — leave ambiguous types alone
      if (/ERR|ERROR|FAIL|INVALID/.test(t)) {
        throw new Error(`Lovense ${where}: ${o.type}`)
      }
    }
  }
}
