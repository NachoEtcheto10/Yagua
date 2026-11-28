import type { Metadata, Viewport } from 'next'
import { Inter, Nunito } from 'next/font/google'
import { Analytics } from '@/components/analytics/Analytics'
import { safeJsonLd, siteGraphJsonLd } from '@/lib/seo'
import { INDEXABLE, SITE } from '@/lib/site'
import './globals.css'

// Títulos: Nunito, redondeada y gruesa como la tipografía de las prendas (KIIING ADVENTURE)
const display = Nunito({ subsets: ['latin'], weight: ['700', '800', '900'], variable: '--font-display-face', display: 'swap' })
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: 'Yaguá | Indumentaria y equipamiento deportivo', template: '%s | Yaguá' },
  description: SITE.description,
  keywords: [
    'Yaguá',
    'indumentaria deportiva',
    'ropa deportiva Concepción del Uruguay',
    'Entre Ríos',
    'King Fishing',
    'ropa de pesca UV',
    'pádel',
    'running',
    'hockey',
    'trekking',
    'camisetas personalizadas clubes',
    'ropa deportiva mayorista Argentina',
  ],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'es_AR',
    siteName: SITE.name,
    title: 'Yaguá | Indumentaria y equipamiento deportivo',
    description: SITE.description,
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Yaguá — Indumentaria y equipamiento deportivo' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Yaguá | Indumentaria y equipamiento deportivo',
    description: SITE.description,
    images: ['/opengraph-image'],
  },
  icons: { icon: '/brand/yagua-logo.svg', apple: '/brand/yagua-logo.svg' },
  robots: INDEXABLE ? undefined : { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#1b181c' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${display.variable} ${inter.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(siteGraphJsonLd()) }} />
        {children}
        <Analytics />
      </body>
    </html>
  )
}
