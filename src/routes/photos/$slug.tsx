import { createFileRoute, notFound } from '@tanstack/react-router'
import { apiOrNull } from '@/lib/api'
import type { Photo, Frame, PrintSize, LicenseOption } from '@/lib/types'
import PhotoDetailClient from '@/components/photo-detail-client'

async function getData(slug: string) {
  return apiOrNull<{ photo: Photo; frames: Frame[]; sizes: PrintSize[]; licenses: LicenseOption[]; related: Photo[] }>(
    `/api/photos/${encodeURIComponent(slug)}`,
  )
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
