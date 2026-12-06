import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  probeLocalIp,
  probeLocalIpRemote,
  discoverConnect,
  stopOnBase,
  vibrateOnBase,
  channelTestOnBase,
  getToys,
  type ToyRow,
} from './lovense-node.ts'

const LOOPBACK_ORIGIN = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i

/** Allow browser CORS only from loopback origins (never *). */
export function applyLoopbackCors(
  req: IncomingMessage | undefined,
  res: ServerResponse,
): void {
  const origin = String(req?.headers?.origin || '')
  if (origin && LOOPBACK_ORIGIN.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
  }
}

export function applyLoopbackCorsOptions(
  req: IncomingMessage,
  res: ServerResponse,
  methods = 'POST, OPTIONS',
): void {
  res.statusCode = 204
  applyLoopbackCors(req, res)
  res.setHeader('Access-Control-Allow-Methods', methods)
  res.setHeader('Access-Control-Allow-Headers', 'content-type')
  res.end()
}

export function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

export function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  req?: IncomingMessage,
) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  applyLoopbackCors(req, res)
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

/** Handle POST /api/lovense — returns true when response written. */
export async function handleLovensePost(
  body: Record<string, unknown>,
  res: ServerResponse,
  req?: IncomingMessage,
): Promise<void> {
  const op = String(body.op || '')
  const reply = (status: number, payload: unknown) => sendJson(res, status, payload, req)

  if (op === 'probe') {
    const localIp = String(body.localIp || body.host || '')
    const mode = String(body.mode || '').toLowerCase()
    const result =
      mode === 'remote' ? await probeLocalIpRemote(localIp) : await probeLocalIp(localIp)
    reply(result.ok ? 200 : 502, result)
    return
  }

  if (op === 'discover') {
    const result = await discoverConnect()
    reply(200, result)
    return
  }

  if (op === 'vibrate') {
    const base = String(body.base || '')
    if (!base) {
      reply(400, { error: 'base required (call probe first)' })
      return
    }
    let intensity = Number(body.intensity)
    if (!Number.isFinite(intensity)) intensity = 10
    if (intensity > 0 && intensity <= 1) intensity = intensity * 20
    const durationSec = Number(body.durationSec) || 2
    const toys = Array.isArray(body.toys) ? (body.toys as ToyRow[]) : []
    const result = await vibrateOnBase(base, intensity, durationSec, toys)
    reply(200, result)
    return
  }

  if (op === 'channel') {
    const base = String(body.base || '')
    if (!base) {
      reply(400, { error: 'base required (call probe first)' })
      return
    }
    let intensity = Number(body.intensity)
    if (!Number.isFinite(intensity)) intensity = 18
    if (intensity > 0 && intensity <= 1) intensity = intensity * 20
    const durationSec = Number(body.durationSec) || 3
    const channel = String(body.channel || body.feature || 'vibrate')
    const toyId = body.toyId != null ? String(body.toyId) : undefined
    const toys = Array.isArray(body.toys) ? (body.toys as ToyRow[]) : []
    try {
      const result = await channelTestOnBase(
        base,
        channel,
        intensity,
        durationSec,
        toys,
        toyId,
      )
      reply(200, result)
    } catch (e) {
      reply(502, {
        ok: false,
        error: e instanceof Error ? e.message : String(e),
      })
    }
    return
  }

  if (op === 'stop') {
    const base = String(body.base || '')
    if (!base) {
      reply(400, { error: 'base required' })
      return
    }
    const toys = Array.isArray(body.toys) ? (body.toys as ToyRow[]) : []
    await stopOnBase(base, toys)
    reply(200, { ok: true })
    return
  }

  if (op === 'toys') {
    const base = String(body.base || '')
    if (!base) {
      reply(400, { error: 'base required' })
      return
    }
    try {
      const { list, raw } = await getToys(base)
      reply(200, { ok: true, list, raw })
    } catch (e) {
      reply(502, {
        ok: false,
        error: e instanceof Error ? e.message : String(e),
      })
    }
    return
  }

  reply(400, {
    error: 'unknown op — use probe | discover | vibrate | channel | stop | toys',
  })
}
