import { Link } from '@tanstack/react-router';
import { AppImage } from '@/components/ui/app-image';
import { ArrowRight } from 'lucide-react';
import type { Collection } from '@/lib/supabase';

type Props = { collections: Collection[] };

export default function CollectionsSection({ collections }: Props) {
  if (!collections.length) return null;

  return (
    <section className="bg-secondary py-20">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">
              Browse by Theme
            </p>
            <h2 className="font-playfair text-3xl sm:text-4xl font-bold">Collections</h2>
          </div>
          <Link
            to="/collections"
            className="hidden sm:flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
          >
            All collections
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {collections.map((col, i) => (
            <Link
              key={col.id}
              to="/collections/$slug" params={{ slug: col.slug }}
              className={`group relative overflow-hidden rounded-2xl bg-background ${
                i === 0 ? 'col-span-2 row-span-2 aspect-square sm:aspect-auto' : 'aspect-square'
              }`}
            >
              {col.cover_url && (
                <AppImage
                  src={`${col.cover_url}?auto=compress&cs=tinysrgb&w=600`}
                  alt={col.name}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-110"
                  sizes={i === 0 ? '(max-width: 640px) 100vw, 50vw' : '(max-width: 640px) 50vw, 25vw'}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5">
                <h3 className={`text-white font-playfair font-bold leading-tight ${i === 0 ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'}`}>
                  {col.name}
                </h3>
                {col.photo_count > 0 && (
                  <p className="text-white/60 text-xs mt-1">{col.photo_count} photographs</p>
                )}
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-6 sm:hidden text-center">
          <Link to="/collections" className="text-sm font-medium underline underline-offset-4 text-muted-foreground hover:text-foreground transition-colors">
            View all collections →
          </Link>
        </div>
      </div>
    </section>
  );
}
