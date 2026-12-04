import type { MetadataRoute } from 'next'
import { db } from '@/lib/db'
import { SITE } from '@/lib/site'

// Se genera al pedirlo (no en el build) para que siempre tenga los productos actuales
export const dynamic = 'force-dynamic'

const HELP_SLUGS = ['envios', 'cambios', 'guia-de-talles', 'medios-de-pago', 'terminos', 'privacidad']

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [sports, products] = await Promise.all([
    db.sport.findMany({
      where: { active: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        categories: {
          orderBy: { sortOrder: 'asc' },
          include: { _count: { select: { products: { where: { active: true } } } } },
        },
      },
    }),
    db.product.findMany({
      where: { active: true },
      orderBy: { updatedAt: 'desc' },
      select: {
        slug: true,
        updatedAt: true,
        sport: { select: { slug: true } },
        category: { select: { slug: true } },
        images: { orderBy: { sortOrder: 'asc' }, take: 3, select: { url: true } },
      },
    }),
  ])

  const url = (path: string) => new URL(path, SITE.url).toString()
  const now = new Date()
  const latestUpdate = products[0]?.updatedAt ?? now

  return [
    { url: url('/'), lastModified: latestUpdate, changeFrequency: 'daily', priority: 1 },
    ...['/ofertas', '/personalizados', '/comunidad', '/mayoristas'].map((p) => ({
      url: url(p),
      lastModified: latestUpdate,
      changeFrequency: 'weekly' as const,
      priority: 0.85,
    })),
    ...sports.flatMap((s) => [
      { url: url(`/${s.slug}`), lastModified: latestUpdate, changeFrequency: 'daily' as const, priority: 0.9 },
      ...s.categories
        .filter((c) => c._count.products > 0)
        .map((c) => ({
          url: url(`/${s.slug}/${c.slug}`),
          lastModified: latestUpdate,
          changeFrequency: 'daily' as const,
          priority: 0.8,
        })),
    ]),
    ...products.map((p) => ({
      url: url(`/${p.sport.slug}/${p.category.slug}/${p.slug}`),
      lastModified: p.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.75,
      ...(p.images.length > 0 ? { images: p.images.map((img) => url(img.url)) } : {}),
    })),
    ...HELP_SLUGS.map((slug) => ({
      url: url(`/ayuda/${slug}`),
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    })),
  ]
}
