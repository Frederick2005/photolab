import { createFileRoute, notFound } from '@tanstack/react-router'
import { supabase } from '@/lib/supabase'
import type { Photo, Frame, PrintSize } from '@/lib/supabase'
import PhotoDetailClient from '@/components/photo-detail-client'

async function getData(slug: string) {
  const [photoRes, framesRes, sizesRes] = await Promise.all([
    supabase.from('photos').select('*').eq('slug', slug).maybeSingle(),
    supabase.from('frames').select('*').order('sort_order'),
    supabase.from('print_sizes').select('*').order('sort_order'),
  ])

  if (!photoRes.data) return null

  const photo = photoRes.data as Photo
  let related: Photo[] = []
  if (photo.tags?.length) {
    const { data } = await supabase
      .from('photos')
      .select('*')
      .neq('id', photo.id)
      .overlaps('tags', photo.tags)
      .limit(6)
    related = (data || []) as Photo[]
  }
  if (related.length < 4) {
    const { data } = await supabase
      .from('photos')
      .select('*')
      .neq('id', photo.id)
      .order('created_at', { ascending: false })
      .limit(6 - related.length)
    related = [...related, ...((data || []) as Photo[])]
  }

  return {
    photo,
    frames: (framesRes.data || []) as Frame[],
    sizes: (sizesRes.data || []) as PrintSize[],
    related: related.slice(0, 6),
  }
}

export const Route = createFileRoute('/photos/$slug')({
  loader: async ({ params }) => {
    const data = await getData(params.slug)
    if (!data) throw notFound()
    return data
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: loaderData.photo.title },
          { name: 'description', content: loaderData.photo.description || loaderData.photo.alt_text || undefined },
          { property: 'og:image', content: loaderData.photo.image_url },
        ]
      : [{ title: 'Photo' }],
  }),
  component: PhotoDetailPage,
})

function PhotoDetailPage() {
  const data = Route.useLoaderData()
  const { photo } = data
  const siteUrl = import.meta.env.VITE_SITE_URL || 'https://luminalibrary.com'
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: photo.title,
    description: photo.description || photo.alt_text || undefined,
    image: photo.image_url,
    brand: { '@type': 'Brand', name: "Oscar's PhotoHub" },
    offers: [
      {
        '@type': 'Offer',
        name: 'Framed Print',
        price: photo.price_print,
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
      },
      {
        '@type': 'Offer',
        name: 'Digital Download',
        price: photo.price_digital,
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
      },
    ],
    url: `${siteUrl}/photos/${photo.slug}`,
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <PhotoDetailClient {...data} />
    </>
  )
}
