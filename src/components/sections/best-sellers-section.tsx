import { Link } from '@tanstack/react-router';
import { AppImage } from '@/components/ui/app-image';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import type { Photo } from '@/lib/supabase';

type Props = { photos: Photo[] };

export default function BestSellersSection({ photos }: Props) {
  if (!photos.length) return null;

  return (
    <section className="max-w-screen-xl mx-auto px-4 sm:px-6 py-20">
      <div className="flex items-end justify-between mb-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">
            Most Loved
          </p>
          <h2 className="font-playfair text-3xl sm:text-4xl font-bold">Best Sellers</h2>
        </div>
        <Link
          to="/explore" search={{ filter: 'bestseller' }}
          className="hidden sm:flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
        >
          View all
          <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {photos.map((photo) => (
          <Link
            key={photo.id}
            to="/photos/$slug" params={{ slug: photo.slug }}
            className="group relative overflow-hidden rounded-xl bg-secondary"
          >
            <div className="aspect-[3/4] relative overflow-hidden">
              <AppImage
                src={photo.thumb_url || photo.image_url}
                alt={photo.alt_text || photo.title}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-105"
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className="absolute bottom-0 inset-x-0 p-2.5 translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 flex justify-center">
                <span className="flex items-center gap-1 bg-white/20 backdrop-blur-sm text-white text-xs px-3 py-1.5 rounded-full font-medium">
                  <ShoppingBag size={11} /> Quick Add
                </span>
              </div>
            </div>
            <div className="p-2.5">
              <p className="text-xs font-semibold leading-tight line-clamp-1">{photo.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5">${Math.min(photo.price_digital, photo.price_print).toFixed(0)}+</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
