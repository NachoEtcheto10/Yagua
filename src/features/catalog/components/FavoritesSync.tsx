'use client'
import { useEffect, useRef } from 'react'
import { syncFavoritesAction } from '@/features/account/actions'
import { useFavorites } from '../favorites'

/** Al iniciar sesión, fusiona los favoritos guardados en localStorage con los de la cuenta en Postgres */
export function FavoritesSync({ userId }: { userId: string | null }) {
  const syncedFor = useRef<string | null>(null)
  useEffect(() => {
    if (!userId || syncedFor.current === userId) return
    syncedFor.current = userId
    const local = useFavorites.getState().favorites
    syncFavoritesAction(local)
      .then((merged) => useFavorites.getState().setFavorites(merged))
      .catch(() => {})
  }, [userId])
  return null
}
