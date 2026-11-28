import { ImageResponse } from 'next/og'
import { SITE } from '@/lib/site'

export const runtime = 'edge'
export const alt = 'Yaguá — Indumentaria y equipamiento deportivo'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#1b181c',
          color: '#ffffff',
          padding: '64px 72px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span
            style={{
              background: '#d8ef36',
              color: '#1b181c',
              padding: '10px 20px',
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
            }}
          >
            CONCEPCIÓN DEL URUGUAY · ENTRE RÍOS
          </span>
          <span style={{ fontSize: 22, color: '#a8a8a8', letterSpacing: '0.1em' }}>ENVÍOS A TODO EL PAÍS</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 124, fontWeight: 900, lineHeight: 0.9, letterSpacing: '-0.03em', textTransform: 'uppercase' }}>
            {SITE.name}
          </div>
          <div style={{ fontSize: 34, color: '#e5e5e2', maxWidth: 940, lineHeight: 1.3 }}>
            Indumentaria y equipamiento deportivo · Running, Pádel, Hockey, Trekking, Niños y King Fishing
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #353137', paddingTop: 24, fontSize: 24, color: '#cccccc' }}>
          <span>{SITE.address}</span>
          <span style={{ color: '#d8ef36', fontWeight: 700 }}>yagua.com.ar</span>
        </div>
      </div>
    ),
    { ...size },
  )
}
