import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://luminalibrary.com';

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/account', '/checkout', '/signin', '/signup'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
