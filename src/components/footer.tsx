import { Link } from '@tanstack/react-router';
import { Instagram, Twitter, Facebook, Mail } from 'lucide-react';

const footerLinks = {
  Shop: [
    { label: 'Explore', href: '/explore' },
    { label: 'Collections', href: '/collections' },
    { label: 'Print Shop', href: '/print-shop' },
    { label: 'Digital Downloads', href: '/downloads' },
  ],
  Company: [
    { label: 'About', href: '/about' },
    { label: 'Journal', href: '/journal' },
    { label: 'Contact', href: '/contact' },
    { label: 'Licensing', href: '/licensing' },
  ],
  Legal: [
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Terms of Service', href: '/terms' },
    { label: 'Copyright', href: '/copyright' },
    { label: 'Cookie Policy', href: '/cookies' },
  ],
};

export default function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8">
          {/* Brand */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="font-playfair text-2xl font-bold tracking-tight">
              Oscar&apos;s<span className="font-light"> PhotoHub</span>
            </Link>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-xs">
              A curated collection of museum-quality fine art photography, available as digital downloads and professionally framed prints.
            </p>
            <div className="flex items-center gap-3 pt-2">
              {[
                { icon: Instagram, label: 'Instagram', href: '#' },
                { icon: Twitter, label: 'Twitter / X', href: '#' },
                { icon: Facebook, label: 'Facebook', href: '#' },
                { icon: Mail, label: 'Email', href: 'mailto:hello@luminalibrary.com' },
              ].map(({ icon: Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  className="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </div>

          {/* Links */}
          {Object.entries(footerLinks).map(([section, links]) => (
            <div key={section} className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {section}
              </h3>
              <ul className="space-y-2">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      to={link.href}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 pt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} Oscar's PhotoHub. All rights reserved.</p>
          <p>All photographs are protected by copyright. Reproduction without licence is prohibited.</p>
        </div>
      </div>
    </footer>
  );
}
