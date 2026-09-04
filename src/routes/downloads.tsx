import { createFileRoute } from '@tanstack/react-router'
import { supabase } from '@/lib/supabase'
import type { Photo } from '@/lib/supabase'
import PhotoCard from '@/components/photo-card'
import { Download } from 'lucide-react'

async function getPhotos(): Promise<Photo[]> {
  const { data } = await supabase
    .from('photos')
    .select('*')
    .eq('download_available', true)
    .order('view_count', { ascending: false })
  return (data || []) as Photo[]
}

export const Route = createFileRoute('/downloads')({
  loader: () => getPhotos(),
  head: () => ({
    meta: [
      { title: 'Digital Downloads' },
      { name: 'description', content: 'Purchase high-resolution digital downloads for personal, commercial, and editorial use.' },
    ],
  }),
  component: DownloadsPage,
})

function DownloadsPage() {
  const photos = Route.useLoaderData()

  return (
    <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-10 page-enter">
      <div className="mb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Instant Access</p>
        <h1 className="font-playfair text-3xl sm:text-4xl font-bold">Digital Downloads</h1>
        <p className="text-muted-foreground text-sm mt-2 max-w-lg">
          Full resolution files available for instant download. Personal, commercial, editorial, and exclusive licenses available.
        </p>
      </div>

      {/* License types */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
        {[
          { label: 'Personal', desc: 'Home decor, personal projects', price: 'From $24' },
          { label: 'Editorial', desc: 'News, journalism, blogging', price: 'From $49' },
          { label: 'Commercial', desc: 'Ads, products, campaigns', price: 'From $149' },
          { label: 'Exclusive', desc: 'Full exclusive rights', price: 'On request' },
        ].map(({ label, desc, price }) => (
          <div key={label} className="bg-secondary rounded-xl p-4 space-y-1">
            <div className="flex items-center gap-1.5">
              <Download size={12} className="text-muted-foreground" />
              <p className="text-xs font-semibold">{label}</p>
            </div>
            <p className="text-xs text-muted-foreground">{desc}</p>
            <p className="text-xs font-medium text-foreground">{price}</p>
          </div>
        ))}
      </div>

      <div className="masonry-grid">
        {photos.map((photo, i) => (
          <PhotoCard key={photo.id} photo={photo} priority={i < 4} />
        ))}
      </div>
    </div>
  )
}
