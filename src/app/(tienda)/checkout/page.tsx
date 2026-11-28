import type { Metadata } from 'next'
import { Container } from '@/components/ui/Container'
import { CheckoutForm } from '@/features/checkout/CheckoutForm'
import { mercadoPagoEnabled } from '@/features/payments/mercadopago'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } }

export default async function CheckoutPage() {
  const session = await auth()
  const [user, defaultAddr] = session?.user?.id
    ? await Promise.all([
        db.user.findUnique({ where: { id: session.user.id }, select: { name: true, phone: true } }),
        db.address.findFirst({ where: { userId: session.user.id }, orderBy: [{ isDefault: 'desc' }, { id: 'desc' }] }),
      ])
    : [null, null]

  const [firstName, ...rest] = (user?.name ?? session?.user?.name ?? '').split(' ')
  return (
    <Container className="py-10 lg:py-14">
      <h1 className="mb-8 font-display text-5xl font-black uppercase italic">Finalizar compra</h1>
      <CheckoutForm
        mpEnabled={mercadoPagoEnabled()}
        defaults={{
          email: session?.user?.email ?? '',
          firstName: firstName ?? '',
          lastName: rest.join(' '),
          phone: user?.phone ?? '',
          ...(defaultAddr
            ? {
                address: {
                  street: defaultAddr.street,
                  number: defaultAddr.number,
                  apartment: defaultAddr.apartment ?? '',
                  city: defaultAddr.city,
                  province: defaultAddr.province,
                  postalCode: defaultAddr.postalCode,
                },
              }
            : {}),
        }}
      />
    </Container>
  )
}
