import {
  Outlet,
  Scripts,
  HeadContent,
  createRootRoute,
  Link,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { ThemeProvider } from '@/components/theme-provider'
import { CartProvider } from '@/lib/cart-store'
import { AuthProvider } from '@/lib/auth-context'
import { WishlistProvider } from '@/lib/wishlist-store'
import Header from '@/components/header'
import Footer from '@/components/footer'
import CartDrawer from '@/components/cart-drawer'
import CookieConsent from '@/components/cookie-consent'
import { Home, Search } from 'lucide-react'
import appCss from '@/styles.css?url'

const SITE_NAME = "Oscar's PhotoHub"
const HOME_TITLE = `${SITE_NAME} — Fine Art Photography`
const DEFAULT_DESCRIPTION =
  'Museum-quality fine art photography as framed prints and digital downloads, photographed by Oscar.'

/** Search-result titles and descriptions for pages that do not set their own. Pages that do (photos, collections…) win. */
const PAGES: Record<string, { title: string; description: string }> = {
  '/explore': {
    title: 'Explore Photography',
    description: 'Browse the full collection of fine art photographs. Filter by theme, orientation, country and price.',
  },
  '/collections': {
    title: 'Photography Collections',
    description: 'Curated photo collections from around the world, available as framed prints and digital downloads.',
  },
  '/print-shop': {
    title: 'Print Shop',
    description: 'Gallery-quality framed photographic prints in a choice of sizes and frames, shipped to your door.',
  },
  '/downloads': {
    title: 'Digital Downloads',
    description: 'High-resolution photo downloads with personal, editorial and commercial licences.',
  },
  '/journal': {
    title: 'Journal',
    description: 'Stories, field notes and behind-the-scenes from the photographer.',
  },
  '/about': {
    title: 'About the Photographer',
    description: `The story behind ${SITE_NAME} and the photographer who made these images.`,
  },
  '/contact': {
    title: 'Contact',
    description: 'Get in touch about prints, licensing, commissions or your order.',
  },
  '/licensing': {
    title: 'Photo Licensing',
    description: 'Personal, editorial and commercial licences for digital photo downloads, explained.',
  },
  '/privacy': { title: 'Privacy Policy', description: `How ${SITE_NAME} collects, uses and protects your data.` },
  '/terms': { title: 'Terms of Service', description: `The terms for using ${SITE_NAME} and buying from it.` },
  '/copyright': { title: 'Copyright Notice', description: `Copyright and usage information for images on ${SITE_NAME}.` },
  '/cookies': { title: 'Cookie Policy', description: `Which cookies ${SITE_NAME} uses and why.` },
}

const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '').replace(/\/$/, '')
const GOOGLE_VERIFICATION = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION as string | undefined

export const Route = createRootRoute({
  head: ({ matches }: any) => {
    const last = matches?.[matches.length - 1]
    const path: string = ((last?.pathname as string | undefined) ?? '/').replace(/(.)\/$/, '$1')
    const page = PAGES[path]
    const title = page ? `${page.title} | ${SITE_NAME}` : HOME_TITLE
    const description = page?.description ?? DEFAULT_DESCRIPTION
    const url = SITE_URL ? `${SITE_URL}${path === '/' ? '' : path}` : undefined

    const jsonLd = SITE_URL
      ? JSON.stringify([
          { '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
          { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
        ])
      : null

    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { title },
        { name: 'description', content: description },
        { name: 'theme-color', content: '#111111' },
        { property: 'og:site_name', content: SITE_NAME },
        { property: 'og:type', content: 'website' },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        ...(url ? [{ property: 'og:url', content: url }] : []),
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description },
        ...(GOOGLE_VERIFICATION ? [{ name: 'google-site-verification', content: GOOGLE_VERIFICATION }] : []),
      ],
      links: [
        ...(url ? [{ rel: 'canonical', href: url }] : []),
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'stylesheet', href: appCss },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Playfair+Display:wght@400;500;600;700;900&display=swap',
        },
      ],
      scripts: jsonLd ? [{ type: 'application/ld+json', children: jsonLd }] : [],
    }
  },
  component: RootComponent,
  notFoundComponent: NotFound,
})

function RootComponent() {
  return (
    <RootDocument>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
        <AuthProvider>
          <WishlistProvider>
            <CartProvider>
              <Header />
              <main>
                <Outlet />
              </main>
              <Footer />
              <CartDrawer />
              <CookieConsent />
            </CartProvider>
          </WishlistProvider>
        </AuthProvider>
      </ThemeProvider>
    </RootDocument>
  )
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="font-sans">
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-16 text-center page-enter">
      <p className="font-playfair text-7xl sm:text-9xl font-bold text-muted-foreground/20">404</p>
      <h1 className="font-playfair text-2xl sm:text-3xl font-bold mt-4">Page not found</h1>
      <p className="text-sm text-muted-foreground mt-2 max-w-sm">
        The page you are looking for may have been moved, deleted, or never existed.
      </p>
      <div className="flex items-center gap-3 mt-6">
        <Link
          to="/"
          className="flex items-center gap-2 px-5 py-2.5 bg-foreground text-background text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity"
        >
          <Home size={14} /> Home
        </Link>
        <Link
          to="/explore"
          className="flex items-center gap-2 px-5 py-2.5 border border-border text-sm font-medium rounded-xl hover:bg-secondary transition-colors"
        >
          <Search size={14} /> Explore Photos
        </Link>
      </div>
    </div>
  )
}
