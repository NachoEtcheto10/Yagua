'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Favoritos y vistos recientemente (sincronizados con la cuenta cuando hay sesión) */
type State = {
  favorites: string[]
  recent: string[]
  setFavorites(slugs: string[]): void
  toggleFavorite(slug: string): boolean
  addRecent(slug: string): void
}

export const useFavorites = create<State>()(
  persist(
    (set, get) => ({
      favorites: [],
      recent: [],
      setFavorites: (favorites) => set({ favorites }),
      toggleFavorite: (slug) => {
        const exists = get().favorites.includes(slug)
        const next = exists ? get().favorites.filter((x) => x !== slug) : [slug, ...get().favorites]
        set({ favorites: next })
        return !exists
      },
      addRecent: (slug) => set((s) => ({ recent: [slug, ...s.recent.filter((x) => x !== slug)].slice(0, 12) })),
    }),
    { name: 'yagua-favs' },
  ),
)
