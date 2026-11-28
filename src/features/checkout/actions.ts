'use server'
import { revalidateTag } from 'next/cache'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { sendOrderCreatedEmails } from '@/lib/email'
import { friendlyError } from '@/lib/errors'
import { orderResultPath } from '@/lib/order-token'
import { checkRateLimit } from '@/lib/rate-limit'
import { createPreference, mercadoPagoEnabled } from '@/features/payments/mercadopago'
import { evaluateCoupon } from './coupon'
import { effectivePrice, shippingCost, transferDiscount, zoneForPostalCode } from './pricing'
import { checkoutSchema, type CheckoutInput } from './schema'

/** "Negro, talle M" (omite lo que es "Único") */
function variantLabel(v: { color: string; size: string }) {
  return [v.color !== 'Único' && v.color, v.size !== 'Único' && `talle ${v.size}`].filter(Boolean).join(', ')
}
const withVariant = (name: string, v: { color: string; size: string }) => (variantLabel(v) ? `${name} (${variantLabel(v)})` : name)

const lineSchema = z.array(z.object({ variantId: z.string().min(1), quantity: z.number().int().min(1).max(20) })).min(1).max(50)

/** Recalcula el carrito con precios y stock de la base. Nunca usa el precio que manda el navegador. */
async function priceLines(lines: z.infer<typeof lineSchema>) {
  const variants = await db.productVariant.findMany({
    where: { id: { in: lines.map((l) => l.variantId) } },
    include: { product: { include: { images: { orderBy: { sortOrder: 'asc' } } } } },
  })
  const priced = lines.map((l) => {
    const v = variants.find((x) => x.id === l.variantId)
    if (!v || !v.product.active) throw new Error('Uno de los productos ya no está disponible. Revisá tu carrito.')
    if (v.stock < l.quantity) {
      throw new Error(v.stock === 0 ? `Se agotó ${withVariant(v.product.name, v)}. Sacalo del carrito para seguir.` : `Solo quedan ${v.stock} de ${withVariant(v.product.name, v)}. Ajustá la cantidad en el carrito.`)
    }
    const image = v.product.images.find((i) => i.color === v.color) ?? v.product.images[0]
    return {
      variant: v,
      quantity: l.quantity,
      unitPrice: effectivePrice(v.product),
      image: image?.url ?? null,
    }
  })
  const subtotal = priced.reduce((n, l) => n + l.unitPrice * l.quantity, 0)
  return { priced, subtotal }
}

/** Para el carrito: valida el cupón con el subtotal real */
export async function checkCoupon(code: string, lines: { variantId: string; quantity: number }[]) {
  const rl = await checkRateLimit('coupon', { limit: 20, windowSec: 300 })
  if (!rl.ok) return { ok: false as const, error: 'Demasiados intentos. Probá de nuevo en unos minutos.' }
  try {
    const { subtotal } = await priceLines(lineSchema.parse(lines))
    return await evaluateCoupon(code, subtotal)
  } catch (e) {
    return { ok: false as const, error: friendlyError(e, 'No se pudo validar el cupón') }
  }
}

/** Cotiza envío por código postal (TODO: Andreani / Correo Argentino) */
export async function quoteShipping(postalCode: string, subtotal: number) {
  const zone = zoneForPostalCode(postalCode)
  if (!zone) return { ok: false as const, error: 'Código postal inválido' }
  return {
    ok: true as const,
    cost: shippingCost(subtotal, zone),
    days: zone === 'local' ? 'En el día' : zone === 'entreRios' ? '2 a 4 días hábiles' : '4 a 7 días hábiles',
  }
}

export type PlaceOrderResult = { ok: true; orderId: string; redirectUrl: string } | { ok: false; error: string }

/** Crea el pedido con montos calculados en el servidor y, si corresponde, la preferencia de Mercado Pago */
export async function placeOrder(input: CheckoutInput, lines: { variantId: string; quantity: number }[]): Promise<PlaceOrderResult> {
  const rl = await checkRateLimit('checkout', { limit: 10, windowSec: 900 })
  if (!rl.ok) return { ok: false, error: 'Hiciste demasiados intentos seguidos. Esperá unos minutos y probá de nuevo.' }

  const parsed = checkoutSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Revisá los datos del formulario' }
  const data = parsed.data
  try {
    const { priced, subtotal } = await priceLines(lineSchema.parse(lines))

    let discount = 0
    let couponCode: string | null = null
    if (data.couponCode) {
      const c = await evaluateCoupon(data.couponCode, subtotal)
      if (!c.ok) return { ok: false, error: c.error }
      discount = c.discount
      couponCode = c.code
    }

    let shipping = 0
    if (data.shippingMethod === 'HOME_DELIVERY') {
      const zone = data.address ? zoneForPostalCode(data.address.postalCode) : null
      if (!zone) return { ok: false, error: 'Código postal inválido' }
      shipping = shippingCost(subtotal, zone)
    }

    if (data.paymentMethod === 'BANK_TRANSFER') discount += transferDiscount(subtotal - discount)
    if (data.paymentMethod === 'MERCADOPAGO' && !mercadoPagoEnabled()) {
      return { ok: false, error: 'Mercado Pago todavía no está configurado. Elegí transferencia o efectivo.' }
    }

    const total = Math.max(0, subtotal - discount + shipping)
    const session = await auth()
    const expiresAt =
      data.paymentMethod === 'MERCADOPAGO'
        ? new Date(Date.now() + 2 * 60 * 60 * 1000) // 2 horas para completar pago en MP
        : data.paymentMethod === 'BANK_TRANSFER'
          ? new Date(Date.now() + 48 * 60 * 60 * 1000) // 48 horas para transferir
          : null

    const order = await db.$transaction(async (tx) => {
      // Reserva atómica de stock
      for (const l of priced) {
        const updated = await tx.productVariant.updateMany({
          where: { id: l.variant.id, stock: { gte: l.quantity } },
          data: { stock: { decrement: l.quantity } },
        })
        if (updated.count === 0) throw new Error(`Se agotó ${withVariant(l.variant.product.name, l.variant)}. Sacalo del carrito para seguir.`)
      }
      // Reserva atómica de cupón (evita exceder maxUses bajo concurrencia)
      if (couponCode) {
        const claimed = await tx.$queryRaw<{ code: string }[]>`
          UPDATE "Coupon"
          SET "usedCount" = "usedCount" + 1
          WHERE "code" = ${couponCode}
            AND "active" = true
            AND ("maxUses" IS NULL OR "usedCount" < "maxUses")
          RETURNING "code"
        `
        if (claimed.length === 0) throw new Error('El cupón ya no tiene usos disponibles.')
      }
      return tx.order.create({
        data: {
          userId: session?.user?.id ?? null,
          email: data.email,
          customerName: `${data.firstName} ${data.lastName}`,
          phone: data.phone,
          dni: data.dni,
          shippingMethod: data.shippingMethod,
          shippingAddress: data.shippingMethod === 'HOME_DELIVERY' ? data.address : undefined,
          paymentMethod: data.paymentMethod,
          subtotal,
          discount,
          shippingCost: shipping,
          total,
          couponCode,
          notes: data.notes || null,
          expiresAt,
          invoiceType: data.invoiceType,
          invoiceCuit: data.invoiceCuit ?? null,
          invoiceBusinessName: data.invoiceBusinessName ?? null,
          items: {
            create: priced.map((l) => ({
              productId: l.variant.productId,
              variantId: l.variant.id,
              productName: l.variant.product.name,
              size: l.variant.size,
              color: l.variant.color,
              image: l.image,
              unitPrice: l.unitPrice,
              quantity: l.quantity,
            })),
          },
          payments: { create: { method: data.paymentMethod, amount: total } },
        },
        include: { items: true },
      })
    })

    // El stock cambió: que las fichas y listados lo muestren al instante
    revalidateTag('catalog')

    if (data.paymentMethod === 'MERCADOPAGO') {
      try {
        const pref = await createPreference(order)
        await db.payment.updateMany({ where: { orderId: order.id }, data: { preferenceId: pref.id } })
        return { ok: true, orderId: order.id, redirectUrl: pref.initPoint }
      } catch (mpErr) {
        // Si Mercado Pago falla al crear la preferencia, liberamos stock y cupón para no dejar pedidos huérfanos
        console.error('createPreference failed, rolling back order', order.id, mpErr)
        await db.$transaction(async (tx) => {
          const cancelled = await tx.order.updateMany({ where: { id: order.id, status: 'PENDING' }, data: { status: 'CANCELLED', expiresAt: null } })
          if (cancelled.count === 1) {
            for (const it of order.items) {
              await tx.productVariant.update({ where: { id: it.variantId }, data: { stock: { increment: it.quantity } } })
            }
            if (order.couponCode) {
              await tx.coupon.updateMany({ where: { code: order.couponCode, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } })
            }
            await tx.payment.updateMany({ where: { orderId: order.id }, data: { status: 'CANCELLED' } })
          }
        })
        revalidateTag('catalog')
        return { ok: false, error: 'Mercado Pago no respondió en este momento. Probá de nuevo o elegí transferencia.' }
      }
    }

    // Transferencia o efectivo: enviamos confirmación por e-mail
    void sendOrderCreatedEmails(order)
    return { ok: true, orderId: order.id, redirectUrl: orderResultPath(order.id) }
  } catch (e) {
    console.error('placeOrder', e)
    return { ok: false, error: friendlyError(e, 'No pudimos crear el pedido. Probá de nuevo en unos minutos.') }
  }
}
