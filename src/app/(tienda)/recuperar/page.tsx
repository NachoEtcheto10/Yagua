import type { Metadata } from 'next'
import { Container } from '@/components/ui/Container'
import { ForgotPasswordForm } from '@/features/auth/AuthForms'

export const metadata: Metadata = { title: 'Recuperar contraseña', robots: { index: false } }

export default function ForgotPasswordPage() {
  return (
    <Container className="max-w-md py-16 lg:py-24">
      <h1 className="font-display text-4xl font-black uppercase italic sm:text-5xl">Recuperar contraseña</h1>
      <p className="mt-2 text-sm text-brand-muted">Ingresá el e-mail con el que te registraste y te mandamos un enlace para crear una contraseña nueva.</p>
      <div className="mt-8">
        <ForgotPasswordForm />
      </div>
    </Container>
  )
}
