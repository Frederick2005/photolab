import { createFileRoute } from '@tanstack/react-router';
import { supabase } from '@/lib/supabase';
import type { Photo } from '@/lib/supabase';
import PhotoCard from '@/components/photo-card';


async function getPhotos(): Promise<Photo[]> {
  const { data } = await supabase
    .from('photos')
    .select('*')
    .eq('print_available', true)
    .order('view_count', { ascending: false });
  return (data || []) as Photo[];
}

function PrintShopPage() {
  const photos = Route.useLoaderData();

  return (
    <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-10 page-enter">
      <div className="mb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Fine Art Prints</p>
        <h1 className="font-playfair text-3xl sm:text-4xl font-bold">Print Shop</h1>
        <p className="text-muted-foreground text-sm mt-2 max-w-md">
          Every print is produced on archival paper with fade-resistant inks. Framed, packaged, and delivered worldwide.
        </p>
      </div>

      {/* Quality badges */}
      <div className="flex flex-wrap gap-3 mb-10">
        {['Archival pigment inks', '100-year colour guarantee', 'White-glove packaging', 'Free worldwide shipping $150+', 'Certificate of authenticity'].map((badge) => (
          <span key={badge} className="px-3 py-1.5 bg-secondary border border-border rounded-full text-xs font-medium text-muted-foreground">
            {badge}
          </span>
        ))}
      </div>

      <div className="masonry-grid">
        {photos.map((photo, i) => (
          <PhotoCard key={photo.id} photo={photo} priority={i < 4} />
        ))}
      </div>
    </div>
  );
}

export const Route = createFileRoute('/print-shop')({
  loader: () => getPhotos(),
  head: () => ({
    meta: [
      { title: 'Print Shop' },
      { name: 'description', content: 'Shop professionally framed fine art prints. Museum quality, shipped worldwide.' },
    ],
  }),
  component: PrintShopPage,
});
