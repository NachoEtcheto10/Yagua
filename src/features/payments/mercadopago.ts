import 'server-only'
import { revalidateTag } from 'next/cache'
import crypto from 'node:crypto'
import { MercadoPagoConfig, Payment, PaymentRefund, Preference } from 'mercadopago'
import { db } from '@/lib/db'
import { sendOrderStatusEmail } from '@/lib/email'
import { orderResultPath } from '@/lib/order-token'
import { COMMERCE, SITE } from '@/lib/site'

// Mercado Pago (Checkout Pro). Con credenciales de PRUEBA funciona en modo sandbox.
// Variables: MP_ACCESS_TOKEN, NEXT_PUBLIC_MP_PUBLIC_KEY, MP_WEBHOOK_SECRET.

export function mercadoPagoEnabled() {
  return !!process.env.MP_ACCESS_TOKEN
}

function client() {
  const accessToken = process.env.MP_ACCESS_TOKEN
  if (!accessToken) throw new Error('Falta MP_ACCESS_TOKEN')
  return new MercadoPagoConfig({ accessToken, options: { timeout: 10000 } })
}

type OrderForPayment = {
  id: string
  number: number
  email: string
  customerName: string
  phone: string
  dni: string | null
  shippingCost: number
  discount: number
  total: number
  shippingAddress: unknown
  items: { productId: string; productName: string; color: string; size: string; unitPrice: number; quantity: number }[]
}

function buildMpItems(order: OrderForPayment) {
  const merchandiseNet = order.total - order.shippingCost
  if (merchandiseNet <= 0 || order.items.length === 0) {
    return [{ id: order.id, title: `Pedido Yaguá #${order.number}`, category_id: 'fashion', quantity: 1, unit_price: order.total, currency_id: 'ARS' }]
  }
  if (order.discount <= 0) {
    return order.items.map((it) => ({
      id: it.productId,
      title: `${it.productName} (${it.color}, ${it.size})`.slice(0, 250),
      category_id: 'fashion',
      quantity: it.quantity,
      unit_price: it.unitPrice,
      currency_id: 'ARS',
    }))
  }
  // Si hay cupón/descuento, prorrateamos proporcionalmente por línea (como 1 línea por producto con precio neto)
  // asegurando que la suma + shippingCost coincida exactamente con order.total.
  const gross = order.items.reduce((s, it) => s + it.unitPrice * it.quantity, 0)
  const ratio = gross > 0 ? merchandiseNet / gross : 1
  const mapped = order.items.map((it) => ({
    id: it.productId,
    title: `${it.productName} (${it.color}, ${it.size}) x${it.quantity}`.slice(0, 250),
    category_id: 'fashion',
    quantity: 1,
    unit_price: Math.max(1, Math.round(it.unitPrice * it.quantity * ratio)),
    currency_id: 'ARS',
  }))
  const sum = mapped.reduce((s, x) => s + x.unit_price, 0)
  const diff = merchandiseNet - sum
  if (diff !== 0 && mapped.length > 0 && mapped[mapped.length - 1].unit_price + diff >= 1) {
    mapped[mapped.length - 1].unit_price += diff
  } else if (diff !== 0) {
    return [{ id: order.id, title: `Pedido Yaguá #${order.number}`, category_id: 'fashion', quantity: 1, unit_price: order.total, currency_id: 'ARS' }]
  }
  return mapped
}

export async function createPreference(order: OrderForPayment) {
  const origin = SITE.url.replace(/\/$/, '')
  const isHttps = origin.startsWith('https://')
  const back = (status: string) => `${origin}${orderResultPath(order.id, { estado: status })}`
  const [firstName, ...surnameParts] = order.customerName.trim().split(/\s+/)
  const addr = order.shippingAddress as { street?: string; number?: string; postalCode?: string } | null
  const items = buildMpItems(order)
  const includeShippingSeparately = items.reduce((s, i) => s + i.unit_price * i.quantity, 0) + order.shippingCost === order.total && order.shippingCost > 0
  const now = new Date()
  const expiresAt = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString()

  const pref = await new Preference(client()).create({
    body: {
      items,
      ...(includeShippingSeparately ? { shipments: { cost: order.shippingCost, mode: 'not_specified' } } : {}),
      payer: {
        email: order.email,
        name: firstName || order.customerName,
        surname: surnameParts.join(' ') || undefined,
        ...(order.dni ? { identification: { type: 'DNI', number: order.dni.replace(/\D/g, '') } } : {}),
        ...(order.phone?.replace(/\D/g, '') ? { phone: { number: order.phone.replace(/\D/g, '') } } : {}),
        ...(addr?.street
          ? {
              address: {
                street_name: addr.street,
                street_number: addr.number?.trim() || undefined,
                zip_code: addr.postalCode?.trim() || undefined,
              },
            }
          : {}),
      },
      external_reference: order.id,
      statement_descriptor: 'YAGUA',
      expires: true,
      expiration_date_from: now.toISOString(),
      expiration_date_to: expiresAt,
      payment_methods: { installments: Math.max(...COMMERCE.interestFreeInstallments) },
      back_urls: { success: back('aprobado'), pending: back('pendiente'), failure: back('rechazado') },
      // Mercado Pago solo acepta auto_return y notificaciones con URLs públicas https (ej. tu URL de Vercel o dominio)
      ...(isHttps ? { auto_return: 'approved' as const, notification_url: `${origin}/api/webhooks/mercadopago` } : {}),
    },
  })
  // En Checkout Pro actual, init_point funciona tanto con credenciales de prueba como de producción
  const initPoint = pref.init_point ?? pref.sandbox_init_point
  if (!pref.id || !initPoint) throw new Error('Mercado Pago no devolvió el link de pago')
  return { id: pref.id, initPoint }
}

/**
 * Emite una devolución total en Mercado Pago cuando el admin marca un pedido pagado como REFUNDED.
 */
export async function refundMercadoPagoPayment(externalPaymentId: string) {
  if (!mercadoPagoEnabled()) return { ok: false as const, skipped: true }
  const id = Number(externalPaymentId)
  if (!Number.isFinite(id)) throw new Error('ID de pago de Mercado Pago inválido')
  await new PaymentRefund(client()).create({ payment_id: id, body: {} })
  return { ok: true as const }
}

/**
 * Verifica la firma del webhook (header x-signature) con MP_WEBHOOK_SECRET.
 * https://www.mercadopago.com.ar/developers/es/docs/your-integrations/notifications/webhooks
 */
export function verifyWebhookSignature(opts: { signature: string | null; requestId: string | null; dataId: string }) {
  const secret = process.env.MP_WEBHOOK_SECRET
  if (!secret || !opts.signature) return false
  const parts = Object.fromEntries(opts.signature.split(',').map((p) => p.trim().split('=') as [string, string]))
  if (!parts.ts || !parts.v1) return false
  const manifest = `id:${opts.dataId.toLowerCase()};${opts.requestId ? `request-id:${opts.requestId};` : ''}ts:${parts.ts};`
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(parts.v1)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

const STATUS_MAP = {
  approved: 'APPROVED',
  authorized: 'APPROVED',
  pending: 'PENDING',
  in_process: 'PENDING',
  in_mediation: 'PENDING',
  rejected: 'REJECTED',
  cancelled: 'CANCELLED',
  refunded: 'REFUNDED',
  charged_back: 'REFUNDED',
} as const

const SOLD_STATUSES = ['PAID', 'PREPARING', 'SHIPPED', 'READY_FOR_PICKUP', 'DELIVERED'] as const

/** Consulta el pago en Mercado Pago (nunca confiamos en lo que viene en la notificación) y actualiza el pedido de forma atómica */
export async function syncPayment(paymentId: string) {
  const mp = await new Payment(client()).get({ id: paymentId })
  const orderId = mp.external_reference
  if (!orderId) return
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } })
  if (!order) return
  const status = STATUS_MAP[(mp.status ?? 'pending') as keyof typeof STATUS_MAP] ?? 'PENDING'

  // Un pago aprobado tiene que cubrir el total calculado por nosotros
  if (status === 'APPROVED' && Math.round(mp.transaction_amount ?? 0) < order.total) {
    console.error(`Pago ${paymentId} por un monto menor al del pedido ${order.number}`)
    return
  }

  let transitionedTo: 'PAID' | 'CANCELLED' | 'REFUNDED' | null = null

  await db.$transaction(async (tx) => {
    await tx.payment.updateMany({
      where: { orderId },
      data: { status, externalId: String(mp.id), raw: JSON.parse(JSON.stringify(mp)) },
    })

    if (status === 'APPROVED') {
      // Transición atómica PENDING -> PAID (evita doble procesamiento entre webhook y retorno del usuario)
      const changed = await tx.order.updateMany({
        where: { id: orderId, status: 'PENDING' },
        data: { status: 'PAID', expiresAt: null },
      })
      if (changed.count === 1) {
        transitionedTo = 'PAID'
        for (const it of order.items) {
          await tx.product.update({ where: { id: it.productId }, data: { soldCount: { increment: it.quantity } } })
        }
      }
    } else if (status === 'REJECTED' || status === 'CANCELLED') {
      const changed = await tx.order.updateMany({
        where: { id: orderId, status: 'PENDING' },
        data: { status: 'CANCELLED', expiresAt: null },
      })
      if (changed.count === 1) {
        transitionedTo = 'CANCELLED'
        for (const it of order.items) {
          await tx.productVariant.update({ where: { id: it.variantId }, data: { stock: { increment: it.quantity } } })
        }
        if (order.couponCode) {
          await tx.coupon.updateMany({ where: { code: order.couponCode, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } })
        }
      }
    } else if (status === 'REFUNDED') {
      // Cubre devoluciones o contracargos sobre pedidos ya pagados
      const changed = await tx.order.updateMany({
        where: { id: orderId, status: { in: [...SOLD_STATUSES] } },
        data: { status: 'REFUNDED', expiresAt: null },
      })
      if (changed.count === 1) {
        transitionedTo = 'REFUNDED'
        for (const it of order.items) {
          await tx.productVariant.update({ where: { id: it.variantId }, data: { stock: { increment: it.quantity } } })
          await tx.product.update({ where: { id: it.productId }, data: { soldCount: { decrement: it.quantity } } })
        }
      }
    }
  })

  if (transitionedTo) {
    revalidateTag('catalog')
    void sendOrderStatusEmail(order, transitionedTo)
  }
}
