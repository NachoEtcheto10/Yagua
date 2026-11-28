import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Container } from '@/components/ui/Container'
import { AddressesPanel, ProfileForm } from '@/features/account/AccountPanels'
import { logoutAction } from '@/features/auth/actions'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { formatPrice } from '@/lib/format'
import { orderResultPath } from '@/lib/order-token'

export const metadata: Metadata = { title: 'Mi cuenta', robots: { index: false } }

const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pendiente de pago',
  PAID: 'Pagado',
  PREPARING: 'En preparación',
  SHIPPED: 'Enviado',
  READY_FOR_PICKUP: 'Listo para retirar',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
  REFUNDED: 'Reintegrado',
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const session = await auth()
  if (!session?.user) redirect('/ingresar?volver=/cuenta')
  const tab = (await searchParams).tab ?? 'pedidos'

  const [orders, user, addresses] = await Promise.all([
    db.order.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      include: { items: true },
      take: 30,
    }),
    db.user.findUnique({ where: { id: session.user.id }, select: { name: true, phone: true, passwordHash: true } }),
    db.address.findMany({ where: { userId: session.user.id }, orderBy: [{ isDefault: 'desc' }, { id: 'desc' }] }),
  ])

  const firstName = (user?.name ?? session.user.name)?.split(' ')[0] ?? ''
  const tabClass = (active: boolean) => (active ? 'border-b-2 border-brand-ink pb-1 text-brand-ink' : 'pb-1 text-brand-muted hover:text-brand-ink')

  return (
    <Container className="max-w-4xl py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl font-black uppercase italic">Hola{firstName ? `, ${firstName}` : ''}</h1>
          <p className="mt-1 text-brand-muted">{session.user.email}</p>
        </div>
        <form action={logoutAction}>
          <button className="text-sm font-semibold underline underline-offset-4">Cerrar sesión</button>
        </form>
      </div>

      <nav className="mt-8 flex flex-wrap gap-5 text-sm font-semibold">
        <Link href="/cuenta" className={tabClass(tab === 'pedidos')}>Mis pedidos</Link>
        <Link href="/cuenta?tab=direcciones" className={tabClass(tab === 'direcciones')}>Direcciones ({addresses.length})</Link>
        <Link href="/cuenta?tab=datos" className={tabClass(tab === 'datos')}>Mis datos</Link>
        <Link href="/favoritos" className="pb-1 text-brand-muted hover:text-brand-ink">Favoritos</Link>
        {session.user.role === 'ADMIN' && <Link href="/admin" className="pb-1 text-brand-accent hover:text-brand-ink">Panel de administración →</Link>}
      </nav>

      <div className="mt-8">
        {tab === 'datos' ? (
          <ProfileForm name={user?.name ?? ''} phone={user?.phone ?? ''} hasPassword={!!user?.passwordHash} />
        ) : tab === 'direcciones' ? (
          <AddressesPanel addresses={addresses} />
        ) : orders.length === 0 ? (
          <p className="bg-brand-mist p-8 text-center">
            Todavía no hiciste pedidos. <Link href="/" className="font-semibold underline">Empezá a comprar</Link>
          </p>
        ) : (
          <ul className="divide-y divide-brand-line border-y border-brand-line">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={orderResultPath(o.id)} className="flex flex-wrap items-center justify-between gap-3 py-4 hover:bg-brand-mist">
                  <span>
                    <span className="font-semibold">Pedido #{o.number}</span>
                    <span className="block text-xs text-brand-muted">
                      {o.createdAt.toLocaleDateString('es-AR')} · {o.items.reduce((n, i) => n + i.quantity, 0)} productos
                      {o.trackingCode && ` · Envío ${o.trackingCode}`}
                    </span>
                  </span>
                  <span className="bg-brand-mist px-2 py-1 text-xs font-semibold uppercase">{ORDER_STATUS_LABEL[o.status]}</span>
                  <span className="font-semibold tabular-nums">{formatPrice(o.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Container>
  )
}
