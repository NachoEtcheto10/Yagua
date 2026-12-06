import path from 'node:path'
import type { NextConfig } from 'next'

// Fotos subidas desde el admin (Neon Object Storage)
const storageHost = (() => {
  try {
    const url = process.env.STORAGE_ENDPOINT_URL || process.env.AWS_ENDPOINT_URL_S3
    return url ? new URL(url).hostname : null
  } catch {
    return null
  }
})()

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://connect.facebook.net https://sdk.mercadopago.com https://http2.mlstatic.com",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https: ${storageHost ? `https://${storageHost}` : ''}`.trim(),
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://api.mercadopago.com https://www.google-analytics.com https://region1.google-analytics.com https://www.facebook.com",
  "frame-src 'self' https://www.google.com https://maps.google.com https://www.mercadopago.com.ar https://www.mercadopago.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://www.mercadopago.com.ar https://www.mercadopago.com https://sandbox.mercadopago.com.ar",
  "frame-ancestors 'self'",
  'upgrade-insecure-requests',
].join('; ')

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  { key: 'Content-Security-Policy', value: csp },
]

const nextConfig: NextConfig = {
  // Raíz del proyecto explícita (hay otro package.json en la carpeta del usuario que confunde a Next)
  outputFileTracingRoot: path.join(__dirname),
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: storageHost ? [{ protocol: 'https', hostname: storageHost }] : [],
  },
  async redirects() {
    return [
      { source: '/tenis', destination: '/padel', permanent: true },
      { source: '/tenis/pelotitas', destination: '/padel/pelotas', permanent: true },
      { source: '/tenis/:path*', destination: '/padel/:path*', permanent: true },
    ]
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ]
  },
  experimental: {
    optimizePackageImports: ['framer-motion'],
    // Fotos: el navegador las achica antes de subirlas (Vercel limita el body a 4,5 MB)
    serverActions: { bodySizeLimit: '4mb' },
  },
}

export default nextConfig
