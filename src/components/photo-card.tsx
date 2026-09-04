import { useState, useEffect } from 'react';
import { AppImage } from '@/components/ui/app-image';
import { Link } from '@tanstack/react-router';
import { Heart, Eye, Award } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWishlist } from '@/lib/wishlist-store';
import type { Photo } from '@/lib/supabase';

type Props = {
  photo: Photo;
  priority?: boolean;
};

export default function PhotoCard({ photo, priority = false }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { isWishlisted, toggle } = useWishlist();

  useEffect(() => { setMounted(true); }, []);

  const src = photo.thumb_url || photo.medium_url || photo.image_url;
  const aspectClass =
    photo.orientation === 'portrait' ? 'aspect-[2/3]' :
    photo.orientation === 'square'   ? 'aspect-square' :
                                        'aspect-[3/2]';

  const liked = mounted && isWishlisted(photo.id);

  return (
    <Link
      to="/photos/$slug" params={{ slug: photo.slug }}
      className="masonry-item block group relative overflow-hidden rounded-xl bg-secondary"
    >
      <div className={cn('relative overflow-hidden', aspectClass)}>
        {/* Skeleton */}
        {!loaded && (
          <div className={cn('absolute inset-0 skeleton', aspectClass)} />
        )}
        <AppImage
          src={src}
          alt={photo.alt_text || photo.title}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
          className={cn(
            'object-cover transition-all duration-500 group-hover:scale-105',
            loaded ? 'opacity-100' : 'opacity-0'
          )}
          onLoad={() => setLoaded(true)}
          priority={priority}
        />

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          {photo.is_limited && (
            <span className="flex items-center gap-1 px-2 py-0.5 bg-amber-500/90 text-white text-[10px] font-semibold rounded-full">
              <Award size={9} /> Limited
            </span>
          )}
          {photo.is_bestseller && (
            <span className="px-2 py-0.5 bg-white/90 text-black text-[10px] font-semibold rounded-full">
              Best Seller
            </span>
          )}
        </div>

        {/* Wishlist button */}
        <button
          onClick={(e) => { e.preventDefault(); toggle(photo.id); }}
          aria-label={liked ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/30 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all duration-200 hover:bg-black/50"
        >
          <Heart
            size={14}
            className={cn('transition-colors', liked ? 'fill-red-400 text-red-400' : 'text-white')}
          />
        </button>

        {/* Info overlay */}
        <div className="absolute bottom-0 inset-x-0 p-3 translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
          <p className="text-white text-sm font-semibold leading-tight line-clamp-1">{photo.title}</p>
          <p className="text-white/70 text-xs mt-0.5">{photo.photographer}</p>
          <div className="flex items-center justify-between mt-2">
            <span className="text-white/90 text-xs font-semibold">
              From ${Math.min(photo.price_digital, photo.price_print).toFixed(0)}
            </span>
            <div className="flex items-center gap-1 text-white/60 text-xs">
              <Eye size={11} />
              {photo.view_count.toLocaleString()}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
