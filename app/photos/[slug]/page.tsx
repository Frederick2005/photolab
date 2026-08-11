import { supabase } from '@/lib/supabase';
import type { Photo, Frame, PrintSize } from '@/lib/supabase';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import PhotoDetailClient from './photo-detail-client';

type Props = { params: { slug: string } };

async function getData(slug: string) {
  const [photoRes, framesRes, sizesRes] = await Promise.all([
    supabase.from('photos').select('*').eq('slug', slug).maybeSingle(),
    supabase.from('frames').select('*').order('sort_order'),
    supabase.from('print_sizes').select('*').order('sort_order'),
  ]);

  if (!photoRes.data) return null;

  // Get related photos (same tags or recent)
  const photo = photoRes.data as Photo;
  let related: Photo[] = [];
  if (photo.tags?.length) {
    const { data } = await supabase
      .from('photos')
      .select('*')
      .neq('id', photo.id)
      .overlaps('tags', photo.tags)
      .limit(6);
    related = (data || []) as Photo[];
  }
  if (related.length < 4) {
    const { data } = await supabase
      .from('photos')
      .select('*')
      .neq('id', photo.id)
      .order('created_at', { ascending: false })
      .limit(6 - related.length);
    related = [...related, ...(data || []) as Photo[]];
  }

  return {
    photo,
    frames: (framesRes.data || []) as Frame[],
    sizes: (sizesRes.data || []) as PrintSize[],
    related: related.slice(0, 6),
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const res = await supabase.from('photos').select('title,description,image_url,alt_text').eq('slug', params.slug).maybeSingle();
  const p = res.data;
  if (!p) return { title: 'Photo' };
  return {
    title: p.title,
    description: p.description || p.alt_text || undefined,
    openGraph: {
      images: [{ url: p.image_url }],
    },
  };
}

export default async function PhotoDetailPage({ params }: Props) {
  const data = await getData(params.slug);
  if (!data) notFound();

  const { photo } = data;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://luminalibrary.com';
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
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PhotoDetailClient {...data} />
    </>
  );
}
