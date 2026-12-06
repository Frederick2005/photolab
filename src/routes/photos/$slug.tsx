import { createFileRoute, notFound } from '@tanstack/react-router'
import { apiOrNull } from '@/lib/api'
import type { Photo, Frame, PrintSize, LicenseOption } from '@/lib/types'
import PhotoDetailClient from '@/components/photo-detail-client'

const SITE_NAME = "Oscar's PhotoHub"
const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '').replace(/\/$/, '')

/** Image and page URLs in search results must be absolute. */
const absolute = (u: string) => (/^https?:\/\//i.test(u) || !SITE_URL ? u : `${SITE_URL}${u.startsWith('/') ? '' : '/'}${u}`)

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
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: `Photo | ${SITE_NAME}` }] }
    const { photo } = loaderData
    const title = `${photo.title} | ${SITE_NAME}`
    const description = photo.description || photo.alt_text || `${photo.title}, a fine art photograph by ${photo.photographer}.`
    const image = absolute(photo.image_url)
    return {
      meta: [
        { title },
        { name: 'description', content: description },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { property: 'og:image', content: image },
        { property: 'og:image:alt', content: photo.alt_text || photo.title },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description },
        { name: 'twitter:image', content: image },
      ],
    }
  },
  component: PhotoDetailPage,
})

function PhotoDetailPage() {
  const data = Route.useLoaderData()
  const { photo } = data
  const url = SITE_URL ? `${SITE_URL}/photos/${photo.slug}` : undefined
  const soldOut = photo.is_limited && photo.edition_size != null && (photo.edition_sold ?? 0) >= photo.edition_size
  const availability = `https://schema.org/${soldOut ? 'SoldOut' : 'InStock'}`

  const offers = [
    photo.print_available && {
      '@type': 'Offer',
      name: 'Framed Print',
      price: photo.price_print,
      priceCurrency: 'USD',
      availability,
      url,
    },
    photo.download_available && {
      '@type': 'Offer',
      name: 'Digital Download',
      price: photo.price_digital,
      priceCurrency: 'USD',
      availability,
      url,
    },
  ].filter(Boolean)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: photo.title,
    description: photo.description || photo.alt_text || undefined,
    image: absolute(photo.image_url),
    brand: { '@type': 'Brand', name: SITE_NAME },
    offers,
    url,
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
