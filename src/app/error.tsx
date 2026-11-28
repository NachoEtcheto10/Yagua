'use client'
import Link from 'next/link'
import { useEffect } from 'react'
import { Container, buttonClass } from '@/components/ui/Container'

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('App error boundary:', error)
  }, [error])

  return (
    <Container className="flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="font-display text-sm font-bold uppercase tracking-[0.3em] text-brand-accent">Algo salió mal</p>
      <h1 className="mt-2 font-display text-5xl font-black uppercase italic sm:text-6xl">Tuvimos un inconveniente</h1>
      <p className="mt-4 max-w-md text-sm text-brand-muted">
        No pudimos cargar esta sección en este momento. Podés volver a intentarlo o regresar al inicio.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className={buttonClass.primary}>
          Reintentar
        </button>
        <Link href="/" className="border-2 border-brand-ink px-6 py-3 font-display text-lg font-bold uppercase transition hover:bg-brand-ink hover:text-white">
          Ir al inicio
        </Link>
      </div>
    </Container>
  )
}
