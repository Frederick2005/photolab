import {
  Outlet,
  Scripts,
  HeadContent,
  createRootRoute,
  Link,
  useRouter,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useEffect } from 'react'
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

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      {
        title: "Oscar's PhotoHub — Fine Art Photography",
      },
      {
        name: 'description',
        content: 'Museum-quality photography for your walls and screens.',
      },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Playfair+Display:wght@400;500;600;700;900&display=swap',
      },
    ],
  }),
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
