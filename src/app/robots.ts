import type { MetadataRoute } from 'next'
import { INDEXABLE, SITE } from '@/lib/site'

export const dynamic = 'force-dynamic'

const PRIVATE_PATHS = [
  '/checkout',
  '/cuenta',
  '/admin',
  '/api/',
  '/ingresar',
  '/registro',
  '/recuperar',
  '/favoritos',
  '/buscar',
  '/mayoristas/catalogo',
  '/mayoristas/pedido',
]

export default function robots(): MetadataRoute.Robots {
  if (!INDEXABLE) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
      // Motores de búsqueda y asistentes de IA (GEO): acceso abierto al catálogo y guías
      { userAgent: ['OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'Google-Extended'], allow: '/', disallow: PRIVATE_PATHS },
    ],
    sitemap: new URL('/sitemap.xml', SITE.url).toString(),
  }
}
