import { NextResponse, type NextRequest } from 'next/server'
import { getCardsBySlugs } from '@/features/catalog/queries'
import { checkRateLimit } from '@/lib/rate-limit'

// Tarjetas de productos por slug (favoritos y vistos recientemente)
export async function GET(req: NextRequest) {
  const rl = await checkRateLimit('api-products', { limit: 60, windowSec: 60 }, req.headers)
  if (!rl.ok) return NextResponse.json({ error: 'Demasiadas consultas' }, { status: 429 })
  const slugs = (req.nextUrl.searchParams.get('slugs') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[a-z0-9-]{1,80}$/.test(s))
    .slice(0, 24)
  return NextResponse.json(await getCardsBySlugs(slugs))
}
