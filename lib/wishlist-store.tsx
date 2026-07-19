'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth-context';

type WishlistItem = {
  id: string;
  photo_id: string;
  photos: {
    slug: string;
    title: string;
    photographer: string;
    image_url: string;
    thumb_url: string | null;
    price_digital: number;
    price_print: number;
    orientation: string | null;
  } | null;
};

type WishlistContextType = {
  items: WishlistItem[];
  loading: boolean;
  photoIds: Set<string>;
  toggle: (photoId: string) => Promise<void>;
  remove: (photoId: string) => Promise<void>;
  isWishlisted: (photoId: string) => boolean;
};

const WishlistContext = createContext<WishlistContextType | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchWishlist = useCallback(async () => {
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from('wishlist_items')
      .select(`
        id, photo_id,
        photos ( slug, title, photographer, image_url, thumb_url, price_digital, price_print, orientation )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    setItems((data || []) as unknown as WishlistItem[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchWishlist();
  }, [fetchWishlist]);

  const toggle = useCallback(async (photoId: string) => {
    if (!user) return;

    const existing = items.find((i) => i.photo_id === photoId);
    if (existing) {
      await supabase.from('wishlist_items').delete().eq('id', existing.id);
      setItems((prev) => prev.filter((i) => i.photo_id !== photoId));
    } else {
      const { data } = await supabase
        .from('wishlist_items')
        .insert({ user_id: user.id, photo_id: photoId })
        .select(`
          id, photo_id,
          photos ( slug, title, photographer, image_url, thumb_url, price_digital, price_print, orientation )
        `)
        .maybeSingle();

      if (data) {
        setItems((prev) => [data as unknown as WishlistItem, ...prev]);
      }
    }
  }, [user, items]);

  const remove = useCallback(async (photoId: string) => {
    if (!user) return;
    await supabase.from('wishlist_items').delete().eq('photo_id', photoId).eq('user_id', user.id);
    setItems((prev) => prev.filter((i) => i.photo_id !== photoId));
  }, [user]);

  const photoIds = new Set(items.map((i) => i.photo_id));
  const isWishlisted = useCallback((photoId: string) => photoIds.has(photoId), [photoIds]);

  return (
    <WishlistContext.Provider value={{ items, loading, photoIds, toggle, remove, isWishlisted }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider');
  return ctx;
}
