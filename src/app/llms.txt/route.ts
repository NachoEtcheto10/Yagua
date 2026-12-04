import { db } from '@/lib/db'
import { getWholesaleSettings } from '@/features/wholesale/settings'
import { COMMERCE, SITE } from '@/lib/site'

export const dynamic = 'force-dynamic'

/**
 * /llms.txt — Archivo estructurado para motores de IA generativa (ChatGPT, Perplexity, Claude, Google AI Overviews).
 */
export async function GET() {
  const [sports, wholesale] = await Promise.all([
    db.sport.findMany({
      where: { active: true },
      orderBy: { sortOrder: 'asc' },
      include: { categories: { orderBy: { sortOrder: 'asc' } } },
    }),
    getWholesaleSettings(),
  ])
  const base = SITE.url.replace(/\/$/, '')
  const sportLines = sports
    .map((s) => {
      const cats = s.categories.map((c) => `[${c.name}](${base}/${s.slug}/${c.slug})`).join(', ')
      return `- [${s.name}](${base}/${s.slug})${s.tagline ? ` — ${s.tagline}` : ''}${cats ? ` (Categorías: ${cats})` : ''}`
    })
    .join('\n')

  const md = `# ${SITE.name} (Yaguá Sport — Ropa Deportiva CdelU)

> ${SITE.description}

## Sobre Yaguá Sport
- **También conocido como:** Yaguá, Yaguá Sport, Yaguá CdelU, Yaguá Deportivo, Yaguá Ropa (tienda de ropa deportiva en Concepción del Uruguay).
- **Ubicación:** ${SITE.address}, ${SITE.city}, Argentina.
- **Horarios:** ${SITE.hours}.
- **WhatsApp:** ${SITE.whatsappDisplay} (https://wa.me/${SITE.whatsapp})
- **Instagram:** ${SITE.instagram}
- **Submarca destacada:** King Fishing (indumentaria técnica para pesca con protección UV y abrigo para río).
- **Envíos:** Envíos a toda Argentina. Envío gratis desde $${COMMERCE.freeShippingFrom.toLocaleString('es-AR')} ARS. En Concepción del Uruguay (CP 3260) entrega en el día sin cargo y retiro gratis en local.
- **Medios de pago:** Mercado Pago (${COMMERCE.interestFreeInstallments.join(' y ')} cuotas sin interés con tarjeta), transferencia bancaria (${COMMERCE.transferDiscountPct}% OFF) y efectivo al retirar en el local.
- **Cambios:** Hasta 30 días desde la recepción del producto sin uso y con etiqueta.

## Deportes y Catálogo
${sportLines}

## Servicios Especiales
- [Personalizados para equipos y clubes](${base}/personalizados): Camisetas, musculosas, remeras técnicas y chombas con colores propios, escudo, nombres y números. Descuentos por volumen desde 20 prendas.
- [Ventas mayoristas (B2B)](${base}/mayoristas): Para tiendas deportivas, clubes, colegios y empresas. ${wholesale.discountPct}% OFF sobre lista con compra mínima de $${wholesale.minPurchase.toLocaleString('es-AR')} ARS.
- [Ofertas](${base}/ofertas): Prendas y equipamiento con descuento vigente.
- [Comunidad Yaguá](${base}/comunidad): Embajadores, jugadores, clubes y asociaciones que visten la marca (incluye colaboración oficial con la Federación Argentina de Pádel — FAP × Yaguá).

## Información y Políticas
- [Envíos y retiros](${base}/ayuda/envios)
- [Cambios y devoluciones](${base}/ayuda/cambios)
- [Guía de talles](${base}/ayuda/guia-de-talles)
- [Medios de pago](${base}/ayuda/medios-de-pago)
- [Términos y condiciones](${base}/ayuda/terminos)
- [Política de privacidad](${base}/ayuda/privacidad)
`

  return new Response(md, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
