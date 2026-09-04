import { createFileRoute, notFound, Link } from '@tanstack/react-router'
import { supabase } from '@/lib/supabase'
import type { Collection, Photo } from '@/lib/supabase'
import PhotoCard from '@/components/photo-card'
import { AppImage } from '@/components/ui/app-image'
import { ArrowLeft } from 'lucide-react'

async function getData(slug: string) {
  const { data: coll } = await supabase
    .from('collections')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()

  if (!coll) return null

  const { data: photoCols } = await supabase
    .from('photo_collections')
    .select('photo_id')
    .eq('collection_id', coll.id)

  const photoIds = (photoCols || []).map((r: { photo_id: string }) => r.photo_id)
  let photos: Photo[] = []
  if (photoIds.length) {
    const { data } = await supabase
      .from('photos')
      .select('*')
      .in('id', photoIds)
      .order('created_at', { ascending: false })
    photos = (data || []) as Photo[]
  }

  return { collection: coll as Collection, photos }
}

export const Route = createFileRoute('/collections/$slug')({
  loader: async ({ params }) => {
    const data = await getData(params.slug)
    if (!data) throw notFound()
    return data
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: loaderData.collection.name },
          { name: 'description', content: loaderData.collection.description || undefined },
        ]
      : [{ title: 'Collection' }],
  }),
  component: CollectionDetailPage,
})

function CollectionDetailPage() {
  const { collection, photos } = Route.useLoaderData()

  return (
    <div className="page-enter">
      {/* Hero */}
      <div className="relative h-64 sm:h-80 overflow-hidden">
        {collection.cover_url && (
          <AppImage
            src={`${collection.cover_url}?auto=compress&cs=tinysrgb&w=1400`}
            alt={collection.name}
            fill
            className="object-cover"
            priority
            sizes="100vw"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10 max-w-screen-xl mx-auto">
          <Link to="/collections" className="flex items-center gap-1.5 text-white/60 text-xs hover:text-white transition-colors mb-4">
            <ArrowLeft size={13} /> All Collections
          </Link>
          <h1 className="text-white font-playfair text-3xl sm:text-5xl font-bold">{collection.name}</h1>
          {collection.description && (
            <p className="text-white/70 text-sm mt-2 max-w-lg">{collection.description}</p>
          )}
          <p className="text-white/50 text-xs mt-2">{photos.length} photographs</p>
        </div>
      </div>

      {/* Grid */}
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-10">
        {photos.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">No photographs in this collection yet.</div>
        ) : (
          <div className="masonry-grid">
            {photos.map((photo, i) => (
              <PhotoCard key={photo.id} photo={photo} priority={i < 4} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
