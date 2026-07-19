import Link from 'next/link';
import { Home, Search } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-16 text-center page-enter">
      <p className="font-playfair text-7xl sm:text-9xl font-bold text-muted-foreground/20">404</p>
      <h1 className="font-playfair text-2xl sm:text-3xl font-bold mt-4">Page not found</h1>
      <p className="text-sm text-muted-foreground mt-2 max-w-sm">
        The page you are looking for may have been moved, deleted, or never existed.
      </p>
      <div className="flex items-center gap-3 mt-6">
        <Link
          href="/"
          className="flex items-center gap-2 px-5 py-2.5 bg-foreground text-background text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity"
        >
          <Home size={14} /> Home
        </Link>
        <Link
          href="/explore"
          className="flex items-center gap-2 px-5 py-2.5 border border-border text-sm font-medium rounded-xl hover:bg-secondary transition-colors"
        >
          <Search size={14} /> Explore Photos
        </Link>
      </div>
    </div>
  );
}
