import { useState, useEffect, useCallback } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import type { Photo } from '@/lib/supabase';
import PhotoCard from '@/components/photo-card';
import { Search, SlidersHorizontal, X, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const ORIENTATIONS = ['landscape', 'portrait', 'square'];
const FILTERS = ['all', 'featured', 'bestseller', 'limited'];

const exploreSearchSchema = z.object({
  q: z.string().optional(),
  filter: z.string().optional(),
});

export const Route = createFileRoute('/explore')({
  validateSearch: exploreSearchSchema,
  component: ExplorePage,
});

function ExplorePage() {
  const searchParams = Route.useSearch();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(searchParams.q || '');
  const [filter, setFilter] = useState(searchParams.filter || 'all');
  const [orientation, setOrientation] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const PAGE_SIZE = 24;

  const fetchPhotos = useCallback(async (reset = false) => {
    setLoading(true);
    const currentPage = reset ? 1 : page;

    let q = supabase.from('photos').select('*');

    if (filter === 'featured')    q = q.eq('is_featured', true);
    if (filter === 'bestseller')  q = q.eq('is_bestseller', true);
    if (filter === 'limited')     q = q.eq('is_limited', true);
    if (orientation)              q = q.eq('orientation', orientation);
    if (query.trim()) {
      q = q.or(`title.ilike.%${query.trim()}%,photographer.ilike.%${query.trim()}%,country.ilike.%${query.trim()}%,location.ilike.%${query.trim()}%`);
    }

    if (sortBy === 'newest')      q = q.order('created_at', { ascending: false });
    else if (sortBy === 'popular') q = q.order('view_count', { ascending: false });
    else if (sortBy === 'price-asc') q = q.order('price_digital');
    else if (sortBy === 'price-desc') q = q.order('price_digital', { ascending: false });

    q = q.range((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE - 1);

    const { data, error } = await q;
    if (error || !data) { setLoading(false); return; }

    setPhotos(reset ? data : (prev) => [...prev, ...data]);
    setHasMore(data.length === PAGE_SIZE);
    if (reset) setPage(1);
    setLoading(false);
  }, [filter, orientation, query, sortBy, page]);

  useEffect(() => {
    fetchPhotos(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, orientation, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => fetchPhotos(true), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  function loadMore() {
    setPage((p) => p + 1);
  }

  useEffect(() => {
    if (page > 1) fetchPhotos(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  return (
    <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-playfair text-3xl sm:text-4xl font-bold mb-2">Explore</h1>
        <p className="text-muted-foreground text-sm">
          {photos.length > 0 ? `${photos.length}+ photographs` : 'Discover our collection'}
        </p>
      </div>

      {/* Search + Controls */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, photographer, location…"
            className="w-full pl-9 pr-4 py-2.5 text-sm bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
          />
          {query && (
            <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X size={14} />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2.5 text-sm bg-secondary border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
          >
            <option value="newest">Newest First</option>
            <option value="popular">Most Popular</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
          <button
            onClick={() => setFiltersOpen((v) => !v)}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors',
              filtersOpen ? 'bg-foreground text-background border-foreground' : 'bg-secondary border-border hover:border-foreground/30'
            )}
          >
            <SlidersHorizontal size={14} />
            Filters
          </button>
        </div>
      </div>

      {/* Filter pills */}
      <div className={cn('space-y-4 mb-6 overflow-hidden transition-all duration-300', filtersOpen ? 'max-h-40' : 'max-h-0')}>
        <div className="flex flex-wrap gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground w-full">Curations</p>
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'px-3.5 py-1.5 text-xs font-medium rounded-full border capitalize transition-colors',
                filter === f
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-secondary border-border hover:border-foreground/40'
              )}
            >
              {f === 'all' ? 'All Photos' : f}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground w-full">Orientation</p>
          {['', ...ORIENTATIONS].map((o) => (
            <button
              key={o || 'any'}
              onClick={() => setOrientation(o)}
              className={cn(
                'px-3.5 py-1.5 text-xs font-medium rounded-full border capitalize transition-colors',
                orientation === o
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-secondary border-border hover:border-foreground/40'
              )}
            >
              {o || 'Any Orientation'}
            </button>
          ))}
        </div>
      </div>

      {/* Masonry Grid */}
      {loading && photos.length === 0 ? (
        <div className="masonry-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className={cn('masonry-item skeleton rounded-xl', i % 3 === 0 ? 'h-72' : i % 3 === 1 ? 'h-48' : 'h-60')} />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
          <Search size={40} className="text-muted-foreground/30" />
          <p className="font-semibold text-lg">No photographs found</p>
          <p className="text-muted-foreground text-sm">Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div className="masonry-grid">
          {photos.map((photo, i) => (
            <PhotoCard key={photo.id} photo={photo} priority={i < 4} />
          ))}
        </div>
      )}

      {/* Load more */}
      {hasMore && !loading && photos.length > 0 && (
        <div className="flex justify-center mt-12">
          <button
            onClick={loadMore}
            className="flex items-center gap-2 px-8 py-3 bg-secondary border border-border rounded-full text-sm font-medium hover:bg-foreground hover:text-background hover:border-foreground transition-all"
          >
            Load More
            <ChevronDown size={14} />
          </button>
        </div>
      )}

      {loading && photos.length > 0 && (
        <div className="flex justify-center mt-8">
          <div className="w-6 h-6 border-2 border-border border-t-foreground rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}
