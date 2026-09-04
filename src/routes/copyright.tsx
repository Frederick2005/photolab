import { Link, createFileRoute } from '@tanstack/react-router';
import { ShieldCheck, Copy, Ban, Mail } from 'lucide-react';


function CopyrightPage() {
  return (
    <div className="page-enter">
      {/* Hero */}
      <div className="border-b border-border bg-secondary/30">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
          <div className="w-14 h-14 rounded-2xl bg-foreground text-background flex items-center justify-center mx-auto mb-5">
            <ShieldCheck size={26} />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-3">Protection</p>
          <h1 className="font-playfair text-3xl sm:text-5xl font-bold">Copyright</h1>
          <p className="text-muted-foreground leading-relaxed mt-4 max-w-xl mx-auto">
            Every photograph on Oscar&apos;s PhotoHub is protected by international copyright law.
            Here&apos;s what that means for you.
          </p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-12">
        {/* Ownership */}
        <section className="space-y-3">
          <h2 className="font-playfair text-xl font-bold">Who Owns the Copyright?</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            The photographer who created each photograph retains full copyright ownership. When you purchase a
            photograph from Oscar&apos;s PhotoHub — whether as a digital download or a physical print — you are
            purchasing a license to use that photograph, not the copyright itself.
          </p>
        </section>

        {/* What you can do */}
        <section className="space-y-4">
          <h2 className="font-playfair text-xl font-bold">What You May Do</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              'Display the photograph in your home or office for personal enjoyment',
              'Share the photograph on personal social media with credit to the photographer',
              'Use the photograph within the scope of your purchased license (Personal, Commercial, or Editorial)',
              'Make minor adjustments such as cropping or resizing for your intended use',
            ].map((item) => (
              <div key={item} className="flex items-start gap-3 bg-secondary/50 rounded-xl p-4">
                <Copy size={16} className="shrink-0 mt-0.5 text-green-500" />
                <p className="text-sm text-muted-foreground leading-relaxed">{item}</p>
              </div>
            ))}
          </div>
        </section>

        {/* What you cannot do */}
        <section className="space-y-4">
          <h2 className="font-playfair text-xl font-bold">What You May Not Do</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              'Resell, sublicense, or redistribute the photograph in any form',
              'Use the photograph beyond the scope of your purchased license',
              'Claim the photograph as your own work or remove watermarks or credits',
              'Use the photograph in AI training datasets or machine learning models',
            ].map((item) => (
              <div key={item} className="flex items-start gap-3 bg-secondary/50 rounded-xl p-4">
                <Ban size={16} className="shrink-0 mt-0.5 text-destructive" />
                <p className="text-sm text-muted-foreground leading-relaxed">{item}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Licensing reference */}
        <section className="space-y-3">
          <h2 className="font-playfair text-xl font-bold">License Types</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            The specific rights granted depend on the license you purchase. We offer Personal, Commercial, and
            Editorial licenses, each with different permitted uses. For full details on what each license allows,
            please see our Licensing page.
          </p>
          <Link
            to="/licensing"
            className="inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4 hover:opacity-70"
          >
            View License Types
          </Link>
        </section>

        {/* DMCA */}
        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="font-playfair text-xl font-bold">Reporting Copyright Infringement</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            If you believe that a photograph on Oscar&apos;s PhotoHub infringes your copyright, please contact us
            immediately with the following information: your contact details, a description of the copyrighted work,
            the URL of the allegedly infringing content, and a statement of good faith belief. We will investigate
            all reports promptly.
          </p>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Mail size={14} />
            <a href="mailto:hello@luminalibrary.com" className="hover:text-foreground transition-colors">
              hello@luminalibrary.com
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}

export const Route = createFileRoute('/copyright')({
  head: () => ({
    meta: [
      { title: 'Copyright' },
      { name: 'description', content: 'Understanding copyright protection for photographs on Oscar\\' },
    ],
  }),
  component: CopyrightPage,
});
