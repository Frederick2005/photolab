import type { Metadata } from 'next';
import { Playfair_Display, Inter } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { CartProvider } from '@/lib/cart-store';
import { AuthProvider } from '@/lib/auth-context';
import { WishlistProvider } from '@/lib/wishlist-store';
import Header from '@/components/header';
import Footer from '@/components/footer';
import CartDrawer from '@/components/cart-drawer';
import CookieConsent from '@/components/cookie-consent';

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://oscars-photohub.bolt.new'),
  title: {
    default: "Oscar's PhotoHub — Fine Art Photography",
    template: "%s | Oscar's PhotoHub",
  },
  description: 'Museum-quality photography for your walls and screens.',
  openGraph: {
    title: "Oscar's PhotoHub — Fine Art Photography",
    description: 'Museum-quality photography for your walls and screens.',
    images: [{ url: 'https://images.pexels.com/photos/1933239/pexels-photo-1933239.jpeg', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: "Oscar's PhotoHub — Fine Art Photography",
    description: 'Museum-quality photography for your walls and screens.',
    images: ['https://images.pexels.com/photos/1933239/pexels-photo-1933239.jpeg'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${playfair.variable} ${inter.variable} font-sans`}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          <AuthProvider>
            <WishlistProvider>
              <CartProvider>
                <Header />
                <main>{children}</main>
                <Footer />
                <CartDrawer />
                <CookieConsent />
              </CartProvider>
            </WishlistProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
