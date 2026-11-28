import type { MetadataRoute } from 'next'
import { SITE } from '@/lib/site'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE.name} — Indumentaria y equipamiento deportivo`,
    short_name: SITE.name,
    description: SITE.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#1b181c',
    lang: 'es-AR',
    icons: [
      {
        src: '/brand/yagua-logo.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  }
}
