import { Suspense } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Explore',
  description: 'Browse thousands of museum-quality fine art photographs.',
};

export default function ExploreLayout({ children }: { children: React.ReactNode }) {
  return <Suspense>{children}</Suspense>;
}
