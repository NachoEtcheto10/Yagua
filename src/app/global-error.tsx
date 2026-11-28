'use client'

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es-AR">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, padding: '4rem 1.5rem', textAlign: 'center', color: '#1b181c' }}>
        <h1 style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>Ocurrió un error inesperado</h1>
        <p style={{ color: '#666', marginBottom: '1.5rem' }}>Probá recargar la página en unos segundos.</p>
        <button
          type="button"
          onClick={reset}
          style={{ background: '#1b181c', color: '#fff', border: 'none', padding: '0.85rem 1.75rem', fontWeight: 700, cursor: 'pointer' }}
        >
          Reintentar
        </button>
      </body>
    </html>
  )
}
