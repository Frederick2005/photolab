import { Link } from '@tanstack/react-router';
import { AppImage } from '@/components/ui/app-image';
import { Award, ArrowRight } from 'lucide-react';
import type { Photo } from '@/lib/supabase';

type Props = { photos: Photo[] };

export default function LimitedEditionSection({ photos }: Props) {
  if (!photos.length) return null;

  return (
    <section className="bg-neutral-900 dark:bg-neutral-950 py-20">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6">
        <div className="flex items-end justify-between mb-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Award size={14} className="text-amber-400" />
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
                Collectors Edition
              </p>
            </div>
            <h2 className="font-playfair text-3xl sm:text-4xl font-bold text-white">
              Limited Edition Prints
            </h2>
            <p className="text-white/50 text-sm mt-2 max-w-md">
              Museum-quality prints produced in strictly limited runs. Each piece ships with a certificate of authenticity.
            </p>
          </div>
          <Link
            to="/explore" search={{ filter: 'limited' }}
            className="hidden sm:flex items-center gap-2 text-sm font-medium text-white/50 hover:text-white transition-colors group"
          >
            View all
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {photos.map((photo) => (
            <Link
              key={photo.id}
              to="/photos/$slug" params={{ slug: photo.slug }}
              className="group relative overflow-hidden rounded-2xl bg-neutral-800 border border-white/5 hover:border-white/20 transition-colors"
            >
              <div className="aspect-[3/4] relative overflow-hidden">
                <AppImage
                  src={photo.thumb_url || photo.image_url}
                  alt={photo.alt_text || photo.title}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                <div className="absolute top-3 left-3 flex items-center gap-1 px-2.5 py-1 bg-amber-500/90 text-white text-xs font-semibold rounded-full">
                  <Award size={10} /> Limited
                </div>
              </div>
              <div className="p-4">
                <h3 className="text-white font-semibold text-sm leading-tight">{photo.title}</h3>
                <p className="text-white/50 text-xs mt-1">{photo.photographer}</p>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/10">
                  <span className="text-amber-400 text-sm font-bold">
                    ${photo.price_print.toFixed(0)}+
                  </span>
                  {photo.edition_size && (
                    <span className="text-white/40 text-xs">
                      Ed. of {photo.edition_size}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
