import { Outlet, Link, ScrollRestoration, createRootRoute } from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/router-devtools';

export const Route = createRootRoute({
  component: RootLayout,
});

function RootLayout() {
  return (
    <>
      <div className="app-shell">
        <header className="topbar">
          <Link to="/" className="brand">
            Photolab
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link to="/">Home</Link>
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
          </nav>
        </header>

        <main className="page-content">
          <Outlet />
        </main>

        <footer className="footer">
          <p>© 2026 Photolab. Built with TanStack + Cloudflare Workers.</p>
        </footer>
      </div>

      <ScrollRestoration />
      <TanStackRouterDevtools position="bottom-right" />
    </>
  );
}
