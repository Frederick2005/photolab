import { createFileRoute } from '@tanstack/react-router';
import { api } from '@/lib/api';
import type { Photo, Collection, JournalPost } from '@/lib/types';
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
  const d = await api<{
    featured: Photo[]; collections: Collection[]; bestsellers: Photo[]; limited: Photo[]; journal: JournalPost[]; hero: Photo | null
  }>('/api/home');
  return d;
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
