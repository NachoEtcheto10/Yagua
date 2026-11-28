import { NextResponse, type NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { SOLD } from '@/features/admin/queries'

export const dynamic = 'force-dynamic'

function csvCell(v: unknown): string {
  const s = v == null ? '' : String(v)
  // Mitiga CSV formula injection en Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return `"${safe.replace(/"/g, '""')}"`
}

function toCsv(headers: string[], rows: unknown[][]) {
  return '\uFEFF' + [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\r\n')
}

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }
  const dbUser = await db.user.findUnique({ where: { id: session.user.id }, select: { role: true } })
  if (dbUser?.role !== 'ADMIN') {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const type = req.nextUrl.searchParams.get('type')
  const today = new Date().toISOString().slice(0, 10)

  if (type === 'orders') {
    const orders = await db.order.findMany({ orderBy: { createdAt: 'desc' }, take: 5000 })
    const csv = toCsv(
      ['Numero', 'Canal', 'Fecha', 'Estado', 'Cliente', 'Email', 'Telefono', 'DNI', 'Factura', 'CUIT', 'Envio', 'Transporte', 'Tracking', 'Pago', 'Subtotal', 'Descuento', 'CostoEnvio', 'Total', 'Cupon'],
      orders.map((o) => [
        o.number, o.channel, o.createdAt.toISOString(), o.status, o.customerName, o.email, o.phone, o.dni ?? '',
        o.invoiceType ?? 'B', o.invoiceCuit ?? '', o.shippingMethod, o.carrier ?? '', o.trackingCode ?? '',
        o.paymentMethod, o.subtotal, o.discount, o.shippingCost, o.total, o.couponCode ?? '',
      ]),
    )
    return new Response(csv, {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="yagua-pedidos-${today}.csv"` },
    })
  }

  if (type === 'newsletter') {
    const subs = await db.newsletterSubscriber.findMany({ orderBy: { createdAt: 'desc' }, take: 10000 })
    const csv = toCsv(['Email', 'FechaSuscripcion'], subs.map((s) => [s.email, s.createdAt.toISOString()]))
    return new Response(csv, {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="yagua-newsletter-${today}.csv"` },
    })
  }

  if (type === 'customers') {
    const buyers = await db.order.groupBy({
      by: ['email'],
      where: { status: { in: SOLD } },
      _sum: { total: true },
      _count: true,
      _max: { createdAt: true },
      orderBy: { _sum: { total: 'desc' } },
      take: 5000,
    })
    const csv = toCsv(
      ['Email', 'Compras', 'TotalGastado', 'UltimaCompra'],
      buyers.map((b) => [b.email, b._count, b._sum.total ?? 0, b._max.createdAt?.toISOString() ?? '']),
    )
    return new Response(csv, {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="yagua-clientes-${today}.csv"` },
    })
  }

  return NextResponse.json({ error: 'Tipo de exportación inválido' }, { status: 400 })
}
