import { useState } from 'react';
import { AppImage } from '@/components/ui/app-image';
import { Link } from '@tanstack/react-router';
import { createFileRoute } from '@tanstack/react-router';
import { Heart, Trash2, ShoppingBag, Loader2 } from 'lucide-react';
import { useWishlist } from '@/lib/wishlist-store';
import { useAuth } from '@/lib/auth-context';
import { useCart } from '@/lib/cart-store';
import { cn } from '@/lib/utils';

function WishlistPage() {
  const { items, loading, remove } = useWishlist();
  const { user, loading: authLoading } = useAuth();
  const { addItem, openCart } = useCart();

  function handleAddToCart(item: typeof items[0]) {
    if (!item.photos) return;
    addItem({
      id: `${item.photo_id}-digital`,
      photoId: item.photo_id,
      title: item.photos.title,
      imageUrl: item.photos.thumb_url || item.photos.image_url,
      photographer: item.photos.photographer,
      productType: 'digital',
      license: 'Personal',
      quantity: 1,
      unitPrice: item.photos.price_digital,
    });
    openCart();
  }

  const aspectClass =
    (o: string | null) =>
      o === 'portrait' ? 'aspect-[2/3]' :
      o === 'square'   ? 'aspect-square' :
                        'aspect-[3/2]';

  if (authLoading) {
    return (
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex justify-center py-20"><Loader2 size={24} className="animate-spin text-muted-foreground" /></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-10 page-enter">
        <div className="flex flex-col items-center justify-center py-24 text-center gap-4">
          <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center">
            <Heart size={28} className="text-muted-foreground/40" />
          </div>
          <div>
            <p className="font-semibold text-lg">Sign in to view your wishlist</p>
            <p className="text-muted-foreground text-sm mt-1 max-w-sm">
              Your wishlist is saved to your account so you can access it from any device.
            </p>
          </div>
          <Link
            to="/signin"
            search={{ redirect: 'wishlist' }}
            className="flex items-center gap-2 px-6 py-3 bg-foreground text-background text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-10 page-enter">
      {/* Header */}
      <div className="flex items-end justify-between mb-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Saved for Later</p>
          <h1 className="font-playfair text-3xl sm:text-4xl font-bold">Wishlist</h1>
          {items.length > 0 && (
            <p className="text-muted-foreground text-sm mt-1">{items.length} {items.length === 1 ? 'photograph' : 'photographs'}</p>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className={cn('skeleton rounded-xl', i % 3 === 0 ? 'h-72' : i % 3 === 1 ? 'h-48' : 'h-60')} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center gap-4">
          <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center">
            <Heart size={28} className="text-muted-foreground/40" />
          </div>
          <div>
            <p className="font-semibold text-lg">Your wishlist is empty</p>
            <p className="text-muted-foreground text-sm mt-1 max-w-sm">
              Save your favourite photographs here by clicking the heart icon on any photo.
            </p>
          </div>
          <Link
            to="/explore"
            className="flex items-center gap-2 px-6 py-3 bg-foreground text-background text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity"
          >
            <ShoppingBag size={15} />
            Browse Gallery
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((item) => (
            <div key={item.id} className="group relative overflow-hidden rounded-xl bg-secondary">
              {item.photos && (
                <>
                  <div className={cn('relative overflow-hidden', aspectClass(item.photos.orientation))}>
                    <AppImage
                      src={item.photos.thumb_url || item.photos.image_url}
                      alt={item.photos.title}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      className="object-cover transition-all duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                    {/* Remove button */}
                    <button
                      onClick={() => remove(item.photo_id)}
                      aria-label="Remove from wishlist"
                      className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/30 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all duration-200 hover:bg-destructive"
                    >
                      <Trash2 size={14} className="text-white" />
                    </button>

                    {/* Info */}
                    <div className="absolute bottom-0 inset-x-0 p-3 translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                      <p className="text-white text-sm font-semibold leading-tight line-clamp-1">{item.photos.title}</p>
                      <p className="text-white/70 text-xs mt-0.5">{item.photos.photographer}</p>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-white/90 text-xs font-semibold">
                          From ${Math.min(item.photos.price_digital, item.photos.price_print).toFixed(0)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="p-2 flex gap-2">
                    <button
                      onClick={() => handleAddToCart(item)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-foreground text-background rounded-lg hover:opacity-90 transition-opacity"
                    >
                      <ShoppingBag size={12} />
                      Add to Cart
                    </button>
                    <Link
                      to="/photos/$slug" params={{ slug: item.photos.slug }}
                      className="flex-1 text-center py-2 text-xs font-medium border border-border rounded-lg hover:bg-secondary transition-colors"
                    >
                      View
                    </Link>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute('/wishlist')({
  component: WishlistPage,
});
