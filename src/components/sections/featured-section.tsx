import { Link } from '@tanstack/react-router';
import { AppImage } from '@/components/ui/app-image';
import { ArrowRight } from 'lucide-react';
import type { Photo } from '@/lib/supabase';

type Props = { photos: Photo[] };

export default function FeaturedSection({ photos }: Props) {
  if (!photos.length) return null;

  const [hero, ...rest] = photos;

  return (
    <section className="max-w-screen-xl mx-auto px-4 sm:px-6 py-20">
      <div className="flex items-end justify-between mb-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">
            Curated Selection
          </p>
          <h2 className="font-playfair text-3xl sm:text-4xl font-bold">Featured Photographs</h2>
        </div>
        <Link
          to="/explore" search={{ filter: 'featured' }}
          className="hidden sm:flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
        >
          View all
          <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>

      <div className="grid grid-cols-12 gap-3 sm:gap-4">
        {/* Hero photo */}
        {hero && (
          <Link
            to="/photos/$slug" params={{ slug: hero.slug }}
            className="col-span-12 md:col-span-8 group relative overflow-hidden rounded-2xl aspect-[4/3] bg-secondary"
          >
            <AppImage
              src={hero.medium_url || hero.image_url}
              alt={hero.alt_text || hero.title}
              fill
              className="object-cover transition-transform duration-700 group-hover:scale-105"
              sizes="(max-width: 768px) 100vw, 66vw"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute bottom-0 left-0 right-0 p-5 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
              <p className="text-white font-playfair text-xl font-bold leading-tight">{hero.title}</p>
              <p className="text-white/70 text-sm mt-1">{hero.photographer} · {hero.country}</p>
            </div>
            {hero.is_featured && (
              <div className="absolute top-3 left-3 px-2.5 py-1 bg-white/90 backdrop-blur-sm text-black text-xs font-semibold rounded-full">
                Featured
              </div>
            )}
          </Link>
        )}

        {/* Side column */}
        <div className="col-span-12 md:col-span-4 grid grid-cols-2 md:grid-cols-1 gap-3 sm:gap-4">
          {rest.slice(0, 2).map((photo) => (
            <Link
              key={photo.id}
              to="/photos/$slug" params={{ slug: photo.slug }}
              className="group relative overflow-hidden rounded-2xl aspect-[4/3] md:flex-1 bg-secondary"
            >
              <AppImage
                src={photo.thumb_url || photo.image_url}
                alt={photo.alt_text || photo.title}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-105"
                sizes="(max-width: 768px) 50vw, 33vw"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className="absolute bottom-0 left-0 right-0 p-3 translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                <p className="text-white text-sm font-semibold leading-tight truncate">{photo.title}</p>
                <p className="text-white/60 text-xs">{photo.photographer}</p>
              </div>
            </Link>
          ))}
        </div>

        {/* Bottom row */}
        {rest.slice(2, 6).map((photo) => (
          <Link
            key={photo.id}
            to="/photos/$slug" params={{ slug: photo.slug }}
            className="col-span-6 sm:col-span-3 group relative overflow-hidden rounded-xl aspect-square bg-secondary"
          >
            <AppImage
              src={photo.thumb_url || photo.image_url}
              alt={photo.alt_text || photo.title}
              fill
              className="object-cover transition-transform duration-500 group-hover:scale-105"
              sizes="25vw"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute bottom-0 left-0 right-0 p-2.5 translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
              <p className="text-white text-xs font-semibold truncate">{photo.title}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-6 sm:hidden text-center">
        <Link to="/explore" search={{ filter: 'featured' }} className="text-sm font-medium underline underline-offset-4 text-muted-foreground hover:text-foreground transition-colors">
          View all featured →
        </Link>
      </div>
    </section>
  );
}
