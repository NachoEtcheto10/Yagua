import type { Metadata } from 'next'
import { Container } from '@/components/ui/Container'
import { ResetPasswordForm } from '@/features/auth/AuthForms'

export const metadata: Metadata = { title: 'Nueva contraseña', robots: { index: false } }

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (
    <Container className="max-w-md py-16 lg:py-24">
      <h1 className="font-display text-4xl font-black uppercase italic sm:text-5xl">Nueva contraseña</h1>
      <p className="mt-2 text-sm text-brand-muted">Elegí una contraseña de al menos 8 caracteres.</p>
      <div className="mt-8">
        <ResetPasswordForm token={token} />
      </div>
    </Container>
  )
}
