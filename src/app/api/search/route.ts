import { NextResponse, type NextRequest } from 'next/server'
import { searchSuggestions } from '@/features/catalog/queries'
import { checkRateLimit } from '@/lib/rate-limit'

export async function GET(req: NextRequest) {
  const rl = await checkRateLimit('api-search', { limit: 60, windowSec: 60 }, req.headers)
  if (!rl.ok) return NextResponse.json({ error: 'Demasiadas consultas' }, { status: 429 })
  const q = (req.nextUrl.searchParams.get('q') ?? '').slice(0, 60)
  const results = await searchSuggestions(q)
  return NextResponse.json(results, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } })
}
