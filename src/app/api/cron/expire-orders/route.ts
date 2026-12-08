import { revalidateTag } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { sendOrderStatusEmail } from '@/lib/email'

export const dynamic = 'force-dynamic'

/**
 * Lo llama una tarea programada: en Netlify cada hora (netlify/functions/expire-orders.mts);
 * en Vercel, el cron diario de vercel.json (el plan Hobby sólo permite crons diarios).
 * Cancela pedidos PENDING vencidos (expiresAt <= ahora)
 * y devuelve automáticamente el stock reservado y el uso del cupón.
 * Requiere header `Authorization: Bearer <CRON_SECRET>` en producción.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (process.env.NODE_ENV === 'production' && !secret) {
    return NextResponse.json({ error: 'CRON_SECRET no configurado' }, { status: 503 })
  }
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const now = new Date()
  const expired = await db.order.findMany({
    where: { status: 'PENDING', expiresAt: { lte: now } },
    include: { items: true },
    take: 50,
  })

  let cancelledCount = 0
  for (const order of expired) {
    const didCancel = await db.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: order.id, status: 'PENDING' },
        data: { status: 'CANCELLED', expiresAt: null },
      })
      if (updated.count === 0) return false
      for (const it of order.items) {
        await tx.productVariant.update({ where: { id: it.variantId }, data: { stock: { increment: it.quantity } } })
      }
      if (order.couponCode) {
        await tx.coupon.updateMany({ where: { code: order.couponCode, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } })
      }
      await tx.payment.updateMany({ where: { orderId: order.id, status: 'PENDING' }, data: { status: 'CANCELLED' } })
      return true
    })
    if (didCancel) {
      cancelledCount += 1
      void sendOrderStatusEmail(order, 'CANCELLED')
    }
  }

  if (cancelledCount > 0) revalidateTag('catalog')
  return NextResponse.json({ ok: true, checked: expired.length, cancelled: cancelledCount })
}
