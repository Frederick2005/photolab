'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { ShoppingBag, Search, Sun, Moon, Menu, X, Heart, User as UserIcon } from 'lucide-react';
import { useCart } from '@/lib/cart-store';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

const navLinks = [
  { label: 'Explore', href: '/explore' },
  { label: 'Collections', href: '/collections' },
  { label: 'Print Shop', href: '/print-shop' },
  { label: 'Downloads', href: '/downloads' },
  { label: 'Journal', href: '/journal' },
  { label: 'About', href: '/about' },
];

export default function Header() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { itemCount, openCart } = useCart();
  const { user, signOut } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [mounted, setMounted] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const isHome = pathname === '/';

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  const headerBg = isHome && !scrolled
    ? 'bg-transparent'
    : 'bg-background/95 backdrop-blur-md border-b border-border/60 shadow-sm';

  const textColor = isHome && !scrolled ? 'text-white' : 'text-foreground';

  return (
    <>
      <header
        className={cn(
          'fixed top-0 inset-x-0 z-50 transition-all duration-300',
          headerBg
        )}
      >
        <div className="max-w-screen-xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <Link
            href="/"
            className={cn(
              'font-playfair text-xl font-bold tracking-tight shrink-0 transition-colors',
              textColor
            )}
          >
            Oscar&apos;s<span className="font-light"> PhotoHub</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-7">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'nav-link text-sm font-medium tracking-wide transition-colors',
                  pathname === link.href ? 'active' : '',
                  textColor,
                  isHome && !scrolled
                    ? 'hover:text-white/80'
                    : 'hover:text-foreground/70'
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Search toggle */}
            <button
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search"
              className={cn(
                'p-2 rounded-full transition-colors hover:bg-white/10',
                textColor
              )}
            >
              {searchOpen ? <X size={18} /> : <Search size={18} />}
            </button>

            {/* Theme toggle */}
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className={cn(
                'p-2 rounded-full transition-colors hover:bg-white/10 hidden sm:flex',
                textColor
              )}
            >
              {!mounted ? <Moon size={18} /> : theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {/* Wishlist */}
            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className={cn(
                'p-2 rounded-full transition-colors hover:bg-white/10 hidden sm:flex',
                textColor
              )}
            >
              <Heart size={18} />
            </Link>

            {/* Account */}
            {!mounted ? (
              <Link
                href="/signin"
                aria-label="Sign in"
                className={cn(
                  'p-2 rounded-full transition-colors hover:bg-white/10',
                  textColor
                )}
              >
                <UserIcon size={18} />
              </Link>
            ) : user ? (
              <Link
                href="/account"
                aria-label="My account"
                className={cn(
                  'p-2 rounded-full transition-colors hover:bg-white/10',
                  textColor
                )}
              >
                <UserIcon size={18} />
              </Link>
            ) : (
              <Link
                href="/signin"
                aria-label="Sign in"
                className={cn(
                  'p-2 rounded-full transition-colors hover:bg-white/10',
                  textColor
                )}
              >
                <UserIcon size={18} />
              </Link>
            )}

            {/* Cart */}
            <button
              onClick={openCart}
              aria-label="Open cart"
              className={cn(
                'relative p-2 rounded-full transition-colors hover:bg-white/10',
                textColor
              )}
            >
              <ShoppingBag size={18} />
              {mounted && itemCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-foreground text-background text-[10px] font-bold flex items-center justify-center px-1">
                  {itemCount > 9 ? '9+' : itemCount}
                </span>
              )}
            </button>

            {/* Mobile menu */}
            <button
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Menu"
              className={cn(
                'p-2 rounded-full transition-colors hover:bg-white/10 lg:hidden',
                textColor
              )}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Search bar */}
        {searchOpen && (
          <div className="border-t border-border/40 bg-background/95 backdrop-blur-md px-4 sm:px-6 py-3">
            <div className="max-w-2xl mx-auto relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && query.trim()) {
                    window.location.href = `/explore?q=${encodeURIComponent(query.trim())}`;
                  }
                }}
                placeholder="Search photographs, collections, locations…"
                className="w-full pl-9 pr-4 py-2 text-sm bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
        )}

        {/* Mobile nav */}
        {mobileOpen && (
          <div className="lg:hidden bg-background/98 backdrop-blur-md border-t border-border/40">
            <nav className="max-w-screen-xl mx-auto px-4 py-4 flex flex-col gap-1">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    pathname === link.href
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  )}
                >
                  {link.label}
                </Link>
              ))}
              <div className="mt-2 pt-2 border-t border-border flex items-center gap-2">
                <button
                  onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                  {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Spacer — only non-hero pages need it */}
      {!isHome && <div className="h-16" />}
    </>
  );
}
