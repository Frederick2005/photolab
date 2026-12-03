import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'

type WishlistItem = {
  id: string
  photo_id: string
  photos: {
    slug: string
    title: string
    photographer: string
    image_url: string
    thumb_url: string | null
    price_digital: number
    price_print: number
    orientation: string | null
  } | null
}

type WishlistContextType = {
  items: WishlistItem[]
  loading: boolean
  photoIds: Set<string>
  toggle: (photoId: string) => Promise<void>
  remove: (photoId: string) => Promise<void>
  isWishlisted: (photoId: string) => boolean
}

const WishlistContext = createContext<WishlistContextType | null>(null)

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [items, setItems] = useState<WishlistItem[]>([])
  const [loading, setLoading] = useState(true)

  const fetchWishlist = useCallback(async () => {
    if (!user) {
      setItems([])
      setLoading(false)
      return
    }

    try {
      const res = await api<{ items: WishlistItem[] }>('/api/wishlist', { auth: true })
      setItems(res.items)
    } catch {
      setItems([])
    }
    setLoading(false)
  }, [user])

  useEffect(() => {
    fetchWishlist()
  }, [fetchWishlist])

  const toggle = useCallback(async (photoId: string) => {
    if (!user) return

    const existing = items.find((i) => i.photo_id === photoId)
    try {
      if (existing) {
        setItems((prev) => prev.filter((i) => i.photo_id !== photoId))
        await api(`/api/wishlist/${encodeURIComponent(photoId)}`, { method: 'DELETE', auth: true })
      } else {
        const res = await api<{ item: WishlistItem }>('/api/wishlist', { auth: true, body: { photoId } })
        setItems((prev) => [res.item, ...prev.filter((i) => i.photo_id !== photoId)])
      }
    } catch {
      fetchWishlist() // resync with the server if the change did not go through
    }
  }, [user, items, fetchWishlist])

  const remove = useCallback(async (photoId: string) => {
    if (!user) return
    setItems((prev) => prev.filter((i) => i.photo_id !== photoId))
    try {
      await api(`/api/wishlist/${encodeURIComponent(photoId)}`, { method: 'DELETE', auth: true })
    } catch {
      fetchWishlist()
    }
  }, [user, fetchWishlist])

  const photoIds = new Set(items.map((i) => i.photo_id))
  const isWishlisted = useCallback((photoId: string) => photoIds.has(photoId), [photoIds])

  return (
    <WishlistContext.Provider value={{ items, loading, photoIds, toggle, remove, isWishlisted }}>
      {children}
    </WishlistContext.Provider>
  )
}

export function useWishlist() {
  const ctx = useContext(WishlistContext)
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider')
  return ctx
}
