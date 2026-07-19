import { supabase } from '@/lib/supabase';
import type { Collection } from '@/lib/supabase';
import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Collections',
  description: 'Browse curated photography collections — Landscapes, Wildlife, Architecture, and more.',
};

async function getCollections(): Promise<Collection[]> {
  const { data } = await supabase.from('collections').select('*').order('sort_order');
  return (data || []) as Collection[];
}

export default async function CollectionsPage() {
  const collections = await getCollections();

  return (
    <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-10 page-enter">
      <div className="mb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Browse</p>
        <h1 className="font-playfair text-3xl sm:text-4xl font-bold">Collections</h1>
        <p className="text-muted-foreground text-sm mt-2 max-w-lg">
          Curated groupings of fine art photography, carefully assembled by theme, location, and subject.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {collections.map((col) => (
          <Link
            key={col.id}
            href={`/collections/${col.slug}`}
            className="group relative overflow-hidden rounded-2xl bg-secondary aspect-[4/3]"
          >
            {col.cover_url && (
              <Image
                src={`${col.cover_url}?auto=compress&cs=tinysrgb&w=700`}
                alt={col.name}
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-110"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6">
              <h2 className="text-white font-playfair text-2xl font-bold leading-tight">
                {col.name}
              </h2>
              {col.description && (
                <p className="text-white/60 text-sm mt-1 line-clamp-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  {col.description}
                </p>
              )}
              {col.photo_count > 0 && (
                <p className="text-white/50 text-xs mt-2">
                  {col.photo_count} photographs
                </p>
              )}
            </div>
          </Link>
        ))}
      </div>

      {collections.length === 0 && (
        <div className="text-center py-20 text-muted-foreground">No collections yet.</div>
      )}
    </div>
  );
}
