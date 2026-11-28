import 'server-only'
import crypto from 'node:crypto'

function secret() {
  return process.env.AUTH_SECRET || process.env.DATABASE_URL || 'yagua-local-fallback-secret'
}

/** Firma HMAC para proteger el acceso a /checkout/resultado sin exponer pedidos por ID */
export function signOrderToken(orderId: string): string {
  return crypto.createHmac('sha256', secret()).update(`order:${orderId}`).digest('hex').slice(0, 32)
}

export function verifyOrderToken(orderId: string, token: string | null | undefined): boolean {
  if (!token) return false
  const expected = signOrderToken(orderId)
  const a = Buffer.from(expected)
  const b = Buffer.from(token)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export function orderResultPath(orderId: string, extra?: Record<string, string>) {
  const params = new URLSearchParams({ pedido: orderId, t: signOrderToken(orderId), ...extra })
  return `/checkout/resultado?${params.toString()}`
}
