import type { MetadataRoute } from 'next'
import { db } from '@/lib/db'
import { SITE } from '@/lib/site'

// Se genera al pedirlo (no en el build) para que siempre tenga los productos actuales
export const dynamic = 'force-dynamic'

const HELP_SLUGS = ['envios', 'cambios', 'guia-de-talles', 'medios-de-pago', 'terminos', 'privacidad']

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [sports, products] = await Promise.all([
    db.sport.findMany({ where: { active: true }, include: { categories: true } }),
    db.product.findMany({ where: { active: true }, select: { slug: true, updatedAt: true, sport: { select: { slug: true } }, category: { select: { slug: true } } } }),
  ])
  const url = (path: string) => new URL(path, SITE.url).toString()
  return [
    { url: url('/'), changeFrequency: 'daily', priority: 1 },
    ...['/ofertas', '/personalizados', '/comunidad', '/mayoristas'].map((p) => ({ url: url(p), changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...HELP_SLUGS.map((slug) => ({ url: url(`/ayuda/${slug}`), changeFrequency: 'monthly' as const, priority: 0.5 })),
    ...sports.flatMap((s) => [
      { url: url(`/${s.slug}`), changeFrequency: 'daily' as const, priority: 0.85 },
      ...s.categories.map((c) => ({ url: url(`/${s.slug}/${c.slug}`), changeFrequency: 'daily' as const, priority: 0.75 })),
    ]),
    ...products.map((p) => ({ url: url(`/${p.sport.slug}/${p.category.slug}/${p.slug}`), lastModified: p.updatedAt, changeFrequency: 'weekly' as const, priority: 0.7 })),
  ]
}
