import { Link, createFileRoute } from '@tanstack/react-router';


const cookieCategories = [
  {
    name: 'Essential',
    description: 'These are required for the site to function. They cannot be disabled.',
    items: [
      { name: 'sb-session', purpose: 'Authentication session token (managed by Supabase)', duration: 'Session' },
    ],
  },
  {
    name: 'Preference',
    description: 'These remember your preferences, such as theme and cart contents.',
    items: [
      { name: 'theme', purpose: 'Stores your light/dark mode preference (managed by next-themes)', duration: '1 year' },
      { name: 'oscars-photohub-cart', purpose: 'Stores your shopping cart items between visits (local storage)', duration: 'Persistent' },
      { name: 'oscars-photohub-wishlist', purpose: 'Stores your saved wishlist items (local storage)', duration: 'Persistent' },
    ],
  },
  {
    name: 'Analytics',
    description: 'These help us understand how visitors use the site so we can improve it.',
    items: [
      { name: 'None currently', purpose: 'We do not use third-party analytics cookies at this time', duration: 'N/A' },
    ],
  },
];

function CookiesPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 page-enter">
      <div className="mb-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Legal</p>
        <h1 className="font-playfair text-3xl sm:text-4xl font-bold">Cookie Policy</h1>
        <p className="text-sm text-muted-foreground mt-3">Last updated: July 14, 2026</p>
      </div>

      <div className="space-y-6 mb-12">
        <section className="space-y-3">
          <h2 className="font-playfair text-xl font-bold">What Are Cookies?</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Cookies are small text files stored on your device by your browser when you visit a website. They allow
            the site to remember your actions and preferences over time. We also use browser local storage, which
            works similarly but can store larger amounts of data.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-playfair text-xl font-bold">How We Use Cookies</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            We use cookies and local storage to keep you logged in, remember your theme preference, and maintain your
            shopping cart and wishlist between visits. We do not use cookies for advertising or sell your data to third
            parties.
          </p>
        </section>
      </div>

      {/* Cookie table */}
      <div className="space-y-6 mb-12">
        {cookieCategories.map((category) => (
          <div key={category.name} className="bg-secondary/50 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-border">
              <h3 className="font-semibold text-sm">{category.name}</h3>
              <p className="text-xs text-muted-foreground mt-1">{category.description}</p>
            </div>
            <div className="divide-y divide-border">
              {category.items.map((item) => (
                <div key={item.name} className="p-5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                  <div className="sm:w-48 shrink-0">
                    <code className="text-xs font-mono bg-background px-2 py-1 rounded">{item.name}</code>
                  </div>
                  <p className="text-sm text-muted-foreground flex-1">{item.purpose}</p>
                  <span className="text-xs text-muted-foreground sm:text-right shrink-0">{item.duration}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-6">
        <section className="space-y-3">
          <h2 className="font-playfair text-xl font-bold">Managing Cookies</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            You can control and delete cookies through your browser settings. Most browsers allow you to refuse
            cookies or alert you when cookies are being sent. Disabling essential cookies may affect site
            functionality, particularly authentication and checkout.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            To clear local storage data (cart and wishlist), you can use your browser&apos;s &quot;Clear browsing data&quot;
            feature and select &quot;Cookies and site data&quot;.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-playfair text-xl font-bold">Third-Party Cookies</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Our authentication provider, Supabase, may set a session cookie to keep you logged in. Our payment
            provider, Flutterwave, may set cookies during the checkout process on their domain. We do not control
            these third-party cookies; please refer to their respective privacy policies.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-playfair text-xl font-bold">Contact</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            If you have questions about our use of cookies, please{' '}
            <Link to="/contact" className="text-foreground underline underline-offset-4 hover:opacity-70">
              contact us
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}

export const Route = createFileRoute('/cookies')({
  head: () => ({
    meta: [
      { title: 'Cookie Policy' },
      { name: 'description', content: 'How Oscar\\' },
    ],
  }),
  component: CookiesPage,
});
