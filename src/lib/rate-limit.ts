import 'server-only'
import { headers } from 'next/headers'

type LimitOpts = { limit: number; windowSec: number }
export type RateLimitResult = { ok: boolean; remaining: number; resetAt: number }

const mem = new Map<string, { count: number; resetAt: number }>()
const MAX_KEYS = 5_000

function memoryLimit(key: string, { limit, windowSec }: LimitOpts): RateLimitResult {
  const now = Date.now()
  if (mem.size > MAX_KEYS) {
    for (const [k, v] of mem) if (v.resetAt <= now) mem.delete(k)
  }
  const cur = mem.get(key)
  if (!cur || cur.resetAt <= now) {
    const resetAt = now + windowSec * 1000
    mem.set(key, { count: 1, resetAt })
    return { ok: true, remaining: Math.max(0, limit - 1), resetAt }
  }
  cur.count += 1
  return { ok: cur.count <= limit, remaining: Math.max(0, limit - cur.count), resetAt: cur.resetAt }
}

/**
 * Rate limiter con soporte para Upstash Redis (producción distribuida en Vercel)
 * y fallback automático en memoria para desarrollo o instancia única.
 */
export async function rateLimit(key: string, opts: LimitOpts): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return memoryLimit(key, opts)

  const bucket = `rl:${key}:${Math.floor(Date.now() / (opts.windowSec * 1000))}`
  const resetAt = (Math.floor(Date.now() / (opts.windowSec * 1000)) + 1) * opts.windowSec * 1000
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([
        ['INCR', bucket],
        ['EXPIRE', bucket, String(opts.windowSec + 5)],
      ]),
      signal: AbortSignal.timeout(1500),
      cache: 'no-store',
    })
    if (!res.ok) return memoryLimit(key, opts)
    const data = (await res.json()) as { result?: number }[]
    const count = Number(data?.[0]?.result ?? 1)
    return { ok: count <= opts.limit, remaining: Math.max(0, opts.limit - count), resetAt }
  } catch {
    // Fail-open con fallback local si Redis no responde
    return memoryLimit(key, opts)
  }
}

export async function getClientIp(reqHeaders?: Headers): Promise<string> {
  const h = reqHeaders ?? (await headers())
  const forwarded = h.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || h.get('x-real-ip')?.trim() || 'unknown'
}

export async function checkRateLimit(scope: string, opts: LimitOpts, reqHeaders?: Headers): Promise<RateLimitResult> {
  const ip = await getClientIp(reqHeaders)
  return rateLimit(`${scope}:${ip}`, opts)
}
