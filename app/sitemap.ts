import { MetadataRoute } from 'next';
import { supabase } from '@/lib/supabase';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://luminalibrary.com';

  const staticPages: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/explore`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/collections`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/print-shop`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/downloads`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/journal`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/about`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/contact`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/licensing`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/privacy`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/terms`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/copyright`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/cookies`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.3 },
  ];

  try {
    const [photosRes, collectionsRes, journalRes] = await Promise.all([
      supabase.from('photos').select('slug, updated_at').order('updated_at', { ascending: false }).limit(500),
      supabase.from('collections').select('slug, created_at').limit(100),
      supabase.from('journal_posts').select('slug, published_at').eq('published', true).limit(100),
    ]);

    const photoPages: MetadataRoute.Sitemap = (photosRes.data || []).map((p: any) => ({
      url: `${baseUrl}/photos/${p.slug}`,
      lastModified: new Date(p.updated_at || p.created_at || new Date()),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    }));

    const collectionPages: MetadataRoute.Sitemap = (collectionsRes.data || []).map((c: any) => ({
      url: `${baseUrl}/collections/${c.slug}`,
      lastModified: new Date(c.created_at || new Date()),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }));

    const journalPages: MetadataRoute.Sitemap = (journalRes.data || []).map((j: any) => ({
      url: `${baseUrl}/journal/${j.slug}`,
      lastModified: new Date(j.published_at || j.created_at || new Date()),
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    }));

    return [...staticPages, ...photoPages, ...collectionPages, ...journalPages];
  } catch {
    return staticPages;
  }
}
