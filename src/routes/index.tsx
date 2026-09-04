import { createFileRoute } from '@tanstack/react-router';
import { supabase } from '@/lib/supabase';
import type { Photo, Collection, JournalPost } from '@/lib/supabase';
import HeroSection from '@/components/sections/hero-section';
import FeaturedSection from '@/components/sections/featured-section';
import CollectionsSection from '@/components/sections/collections-section';
import StatsBar from '@/components/sections/stats-bar';
import BestSellersSection from '@/components/sections/best-sellers-section';
import LimitedEditionSection from '@/components/sections/limited-edition-section';
import JournalSection from '@/components/sections/journal-section';
import NewsletterSection from '@/components/sections/newsletter-section';
import TestimonialsSection from '@/components/sections/testimonials-section';

export const Route = createFileRoute('/')({
  loader: () => getData(),
  component: HomePage,
});

async function getData() {
  const [featuredRes, collectionsRes, bestsellersRes, limitedRes, journalRes, heroRes] = await Promise.all([
    supabase.from('photos').select('*').eq('is_featured', true).order('created_at', { ascending: false }).limit(8),
    supabase.from('collections').select('*').order('sort_order').limit(8),
    supabase.from('photos').select('*').eq('is_bestseller', true).order('view_count', { ascending: false }).limit(6),
    supabase.from('photos').select('*').eq('is_limited', true).order('created_at', { ascending: false }).limit(4),
    supabase.from('journal_posts').select('*').eq('published', true).order('published_at', { ascending: false }).limit(3),
    supabase.from('photos').select('*').eq('is_featured', true).order('view_count', { ascending: false }).limit(1),
  ]);

  return {
    featured: (featuredRes.data || []) as Photo[],
    collections: (collectionsRes.data || []) as Collection[],
    bestsellers: (bestsellersRes.data || []) as Photo[],
    limited: (limitedRes.data || []) as Photo[],
    journal: (journalRes.data || []) as JournalPost[],
    hero: (heroRes.data?.[0] || null) as Photo | null,
  };
}

function HomePage() {
  const { featured, collections, bestsellers, limited, journal, hero } = Route.useLoaderData();

  return (
    <div className="page-enter">
      <HeroSection hero={hero} />
      <StatsBar />
      <FeaturedSection photos={featured} />
      <CollectionsSection collections={collections} />
      <BestSellersSection photos={bestsellers} />
      <LimitedEditionSection photos={limited} />
      <TestimonialsSection />
      <JournalSection posts={journal} />
      <NewsletterSection />
    </div>
  );
}
