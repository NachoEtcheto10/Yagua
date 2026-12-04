import { COMMERCE, SITE } from './site'

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export function absoluteUrl(path: string) {
  return new URL(path, SITE.url).toString()
}

/**
 * Datos estructurados globales (SEO + GEO local Concepción del Uruguay + motores de IA):
 * Organization + SportingGoodsStore (LocalBusiness) + WebSite (SearchAction).
 */
export function siteGraphJsonLd() {
  const base = SITE.url.replace(/\/$/, '')
  const sameAs = [SITE.instagram, SITE.facebook].filter(Boolean)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: SITE.name,
        alternateName: ['Yaguá Sport', 'Yaguá CdelU', 'Yaguá Deportivo', 'Yaguá Ropa', 'Yaguá Deportes'],
        legalName: SITE.legalName,
        url: base,
        logo: absoluteUrl('/brand/yagua-logo.svg'),
        sameAs,
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: `+${SITE.whatsapp}`,
          email: SITE.email,
          contactType: 'customer service',
          areaServed: 'AR',
          availableLanguage: ['Spanish'],
        },
      },
      {
        '@type': 'SportingGoodsStore',
        '@id': `${base}/#store`,
        name: 'Yaguá Sport',
        alternateName: ['Yaguá', 'Yaguá CdelU', 'Yaguá Deportivo', 'Yaguá Ropa', 'Ropa deportiva CdelU'],
        description: SITE.description,
        url: base,
        image: absoluteUrl('/opengraph-image'),
        telephone: `+${SITE.whatsapp}`,
        email: SITE.email,
        priceRange: '$$',
        currenciesAccepted: 'ARS',
        paymentAccepted: 'Mercado Pago, Tarjeta de crédito, Tarjeta de débito, Transferencia bancaria, Efectivo',
        address: {
          '@type': 'PostalAddress',
          streetAddress: SITE.address,
          addressLocality: 'Concepción del Uruguay',
          addressRegion: 'Entre Ríos',
          postalCode: '3260',
          addressCountry: 'AR',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: -32.4846,
          longitude: -58.2321,
        },
        areaServed: [
          { '@type': 'City', name: 'Concepción del Uruguay' },
          { '@type': 'AdministrativeArea', name: 'Entre Ríos' },
          { '@type': 'Country', name: 'Argentina' },
        ],
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
            opens: '08:00',
            closes: '20:00',
          },
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Saturday'],
            opens: '08:00',
            closes: '13:00',
          },
        ],
        sameAs,
        parentOrganization: { '@id': `${base}/#organization` },
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        url: base,
        name: 'Yaguá Sport',
        alternateName: ['Yaguá', 'Yaguá CdelU', 'Yaguá Deportivo'],
        inLanguage: 'es-AR',
        publisher: { '@id': `${base}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${base}/buscar?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  }
}

export function breadcrumbJsonLd(items: { name: string; href: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: it.name,
      item: absoluteUrl(it.href),
    })),
  }
}

export function faqJsonLd(items: { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({
      '@type': 'Question',
      name: it.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: it.answer,
      },
    })),
  }
}

export function productJsonLd(opts: {
  name: string
  description: string
  images: string[]
  sku?: string
  brandName: string
  categoryName: string
  href: string
  price: number
  inStock: boolean
}) {
  const validUntil = new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10)
  const freeShipping = opts.price >= COMMERCE.freeShippingFrom
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: opts.name,
    description: opts.description,
    category: opts.categoryName,
    image: opts.images.map((u) => absoluteUrl(u)),
    ...(opts.sku && { sku: opts.sku }),
    brand: { '@type': 'Brand', name: opts.brandName },
    offers: {
      '@type': 'Offer',
      url: absoluteUrl(opts.href),
      priceCurrency: 'ARS',
      price: opts.price,
      priceValidUntil: validUntil,
      availability: opts.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: SITE.name },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'AR' },
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: freeShipping ? 0 : COMMERCE.shipping.rest,
          currency: 'ARS',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 2, unitCode: 'DAY' },
          transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 7, unitCode: 'DAY' },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'AR',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 30,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
      },
    },
  }
}
