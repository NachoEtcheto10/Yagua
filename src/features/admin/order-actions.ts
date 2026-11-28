'use server'
import { revalidatePath, revalidateTag } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db'
import { sendOrderStatusEmail } from '@/lib/email'
import { friendlyError } from '@/lib/errors'
import { mercadoPagoEnabled, refundMercadoPagoPayment } from '@/features/payments/mercadopago'
import { requireAdmin } from './guard'
import { SOLD } from './queries'

const STATUSES = ['PENDING', 'PAID', 'PREPARING', 'SHIPPED', 'READY_FOR_PICKUP', 'DELIVERED', 'CANCELLED', 'REFUNDED'] as const
const CLOSED = new Set(['CANCELLED', 'REFUNDED'])

export type ActionResult = { ok: true } | { ok: false; error: string }

/**
 * Cambia el estado de un pedido manteniendo stock, cupones, Mercado Pago y notificaciones consistentes:
 * - al confirmar el pago (PENDING -> pagado/preparación/...) suma a "lo más vendido" y aprueba el pago
 * - al cancelar o reintegrar devuelve el stock reservado y el uso del cupón
 * - al reintegrar un pedido cobrado por Mercado Pago dispara el refund real vía API de MP
 */
export async function setOrderStatus(orderId: string, next: string): Promise<ActionResult> {
  await requireAdmin()
  const status = z.enum(STATUSES).safeParse(next)
  if (!status.success) return { ok: false, error: 'Estado inválido' }
  const to = status.data

  let notifyOrder: { id: string; number: number; email: string; customerName: string; carrier: string | null; trackingCode: string | null; trackingUrl: string | null } | null = null

  try {
    // Si es REFUNDED sobre un pago aprobado de Mercado Pago, procesamos primero la devolución real en MP
    if (to === 'REFUNDED' && mercadoPagoEnabled()) {
      const existing = await db.order.findUnique({ where: { id: orderId }, include: { payments: true } })
      const mpPayment = existing?.payments.find((p) => p.method === 'MERCADOPAGO' && p.status === 'APPROVED' && p.externalId)
      if (mpPayment?.externalId) {
        await refundMercadoPagoPayment(mpPayment.externalId)
      }
    }

    await db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } })
      if (!order) throw new Error('El pedido no existe')
      const from = order.status
      if (from === to) return
      if (CLOSED.has(from)) throw new Error('Un pedido cancelado no se puede reabrir. Creá uno nuevo.')

      // Evita procesar dos veces si dos personas cambian el estado al mismo tiempo
      const changed = await tx.order.updateMany({
        where: { id: orderId, status: from },
        data: {
          status: to,
          ...(to !== 'PENDING' ? { expiresAt: null } : {}),
          ...(to === 'SHIPPED' && !order.shippedAt ? { shippedAt: new Date() } : {}),
        },
      })
      if (changed.count === 0) throw new Error('El pedido cambió mientras lo editabas. Recargá la página.')

      const wasSold = SOLD.includes(from)
      const isSold = SOLD.includes(to)
      if (!wasSold && isSold) {
        for (const it of order.items) await tx.product.update({ where: { id: it.productId }, data: { soldCount: { increment: it.quantity } } })
        await tx.payment.updateMany({ where: { orderId, status: 'PENDING' }, data: { status: 'APPROVED' } })
      }
      if (CLOSED.has(to)) {
        for (const it of order.items) await tx.productVariant.update({ where: { id: it.variantId }, data: { stock: { increment: it.quantity } } })
        if (wasSold) for (const it of order.items) await tx.product.update({ where: { id: it.productId }, data: { soldCount: { decrement: it.quantity } } })
        if (order.couponCode) {
          await tx.coupon.updateMany({ where: { code: order.couponCode, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } })
        }
        await tx.payment.updateMany({ where: { orderId }, data: { status: to === 'REFUNDED' ? 'REFUNDED' : 'CANCELLED' } })
      }

      notifyOrder = {
        id: order.id,
        number: order.number,
        email: order.email,
        customerName: order.customerName,
        carrier: order.carrier,
        trackingCode: order.trackingCode,
        trackingUrl: order.trackingUrl,
      }
    })
  } catch (e) {
    return { ok: false, error: friendlyError(e, 'No se pudo actualizar el pedido. Probá de nuevo.') }
  }

  if (notifyOrder) void sendOrderStatusEmail(notifyOrder, to)
  revalidatePath('/admin', 'layout')
  revalidateTag('catalog')
  return { ok: true }
}

export async function setOrderNotes(orderId: string, notes: string): Promise<ActionResult> {
  await requireAdmin()
  const parsed = z.string().max(1000).safeParse(notes)
  if (!parsed.success) return { ok: false, error: 'La nota es demasiado larga' }
  await db.order.update({ where: { id: orderId }, data: { notes: parsed.data || null } })
  revalidatePath(`/admin/pedidos/${orderId}`)
  return { ok: true }
}

const trackingSchema = z.object({
  carrier: z.string().trim().max(80).optional().or(z.literal('')),
  trackingCode: z.string().trim().max(100).optional().or(z.literal('')),
  trackingUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => !v || /^https?:\/\//i.test(v), 'El enlace debe empezar con https://')
    .optional()
    .or(z.literal('')),
})

export async function setOrderTracking(orderId: string, input: { carrier?: string; trackingCode?: string; trackingUrl?: string }): Promise<ActionResult> {
  await requireAdmin()
  const parsed = trackingSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos de envío inválidos' }
  await db.order.update({
    where: { id: orderId },
    data: {
      carrier: parsed.data.carrier || null,
      trackingCode: parsed.data.trackingCode || null,
      trackingUrl: parsed.data.trackingUrl || null,
    },
  })
  revalidatePath(`/admin/pedidos/${orderId}`)
  return { ok: true }
}
