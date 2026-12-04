import type { Metadata, Viewport } from 'next'
import { Inter, Nunito } from 'next/font/google'
import { Analytics } from '@/components/analytics/Analytics'
import { safeJsonLd, siteGraphJsonLd } from '@/lib/seo'
import { INDEXABLE, SITE } from '@/lib/site'
import './globals.css'

// Títulos: Nunito, redondeada y gruesa como la tipografía de las prendas (KIIING ADVENTURE)
const display = Nunito({ subsets: ['latin'], weight: ['700', '800', '900'], variable: '--font-display-face', display: 'swap' })
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

const DEFAULT_TITLE = 'Yaguá Sport | Ropa e Indumentaria Deportiva en Concepción del Uruguay (CdelU)'

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: DEFAULT_TITLE, template: '%s | Yaguá Sport' },
  description: SITE.description,
  keywords: [
    'yagua',
    'Yaguá',
    'yagua sport',
    'yagua cdelu',
    'yagua ropa',
    'yagua deportivo',
    'yagua deportes',
    'yagua concepcion del uruguay',
    'ropa deportiva cdelu',
    'ropa deportiva Concepcion del Uruguay',
    'indumentaria deportiva Concepcion del Uruguay',
    'casa de deportes Concepcion del Uruguay',
    'ropa deportiva Entre Rios',
    'equipamiento deportivo Argentina',
    'King Fishing',
    'ropa de pesca UV',
    'ropa de padel',
    'ropa de running',
    'indumentaria hockey',
    'ropa trekking',
    'camisetas personalizadas clubes',
    'ropa deportiva mayorista Argentina',
  ],
  verification: {
    google: 'jfG08jpSy2tRiHMONICUDMz9yF-fmJfY80fT3uGDqQc',
  },
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'es_AR',
    siteName: 'Yaguá Sport',
    title: DEFAULT_TITLE,
    description: SITE.description,
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Yaguá Sport — Ropa e indumentaria deportiva en Concepción del Uruguay' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: DEFAULT_TITLE,
    description: SITE.description,
    images: ['/opengraph-image'],
  },
  icons: { icon: '/brand/yagua-logo.svg', apple: '/brand/yagua-logo.svg' },
  robots: INDEXABLE ? { index: true, follow: true } : { index: false, follow: false },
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
