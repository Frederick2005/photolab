import { Link, createFileRoute } from '@tanstack/react-router';
import { Check, X, ArrowRight } from 'lucide-react';


const licenses = [
  {
    name: 'Personal',
    price: 'From $25',
    description: 'For personal, non-commercial use. Perfect for decorating your home or office space.',
    features: [
      { label: 'Digital download for personal display', included: true },
      { label: 'Print for personal/home use', included: true },
      { label: 'Social media sharing (credit required)', included: true },
      { label: 'Commercial use', included: false },
      { label: 'Editorial use', included: false },
      { label: 'Resale or redistribution', included: false },
    ],
  },
  {
    name: 'Commercial',
    price: 'From $150',
    description: 'For use in commercial projects, marketing materials, and business contexts.',
    features: [
      { label: 'All Personal license benefits', included: true },
      { label: 'Use in marketing & advertising', included: true },
      { label: 'Use on websites and digital products', included: true },
      { label: 'Print in promotional materials', included: true },
      { label: 'Editorial use', included: false },
      { label: 'Resale or redistribution', included: false },
    ],
  },
  {
    name: 'Editorial',
    price: 'From $75',
    description: 'For use in news, educational, and editorial contexts where the photograph accompanies text.',
    features: [
      { label: 'All Personal license benefits', included: true },
      { label: 'Use in news articles & blog posts', included: true },
      { label: 'Use in educational materials', included: true },
      { label: 'Use in books and publications', included: true },
      { label: 'Commercial advertising use', included: false },
      { label: 'Resale or redistribution', included: false },
    ],
  },
];

const faqs = [
  {
    q: 'Can I use a photograph for a client project?',
    a: 'Yes — you will need a Commercial license for any work created for a client or business. The Personal license does not cover client or commercial work.',
  },
  {
    q: 'What counts as editorial use?',
    a: 'Editorial use includes news articles, blog posts, educational materials, books, and other publications where the photograph accompanies text. It does not include advertising or promotional content.',
  },
  {
    q: 'Can I resell the digital download?',
    a: 'No. None of our licenses permit resale or redistribution of the digital files. You may not resell, share, or distribute the downloaded photographs.',
  },
  {
    q: 'Do I need to credit the photographer?',
    a: 'Credit is required for Personal and Editorial licenses. For Commercial licenses, credit is appreciated but not required.',
  },
  {
    q: 'Can I modify the photograph?',
    a: 'Minor modifications (cropping, resizing) are permitted under all licenses. Significant alterations that change the nature of the image require explicit written permission.',
  },
  {
    q: 'How long does the license last?',
    a: 'All licenses are perpetual — they last forever for the specific use case purchased. There are no recurring fees.',
  },
];

function LicensingPage() {
  return (
    <div className="page-enter">
      {/* Hero */}
      <div className="border-b border-border bg-secondary/30">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-3">Usage Rights</p>
          <h1 className="font-playfair text-3xl sm:text-5xl font-bold mb-4">Licensing</h1>
          <p className="text-muted-foreground leading-relaxed">
            Every photograph on Oscar&apos;s PhotoHub is available under clear, transparent licensing.
            Choose the license that fits your needs — personal enjoyment, commercial work, or editorial publication.
          </p>
        </div>
      </div>

      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-16 space-y-20">
        {/* License cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {licenses.map((license, idx) => (
            <div
              key={license.name}
              className={`rounded-2xl border p-8 space-y-6 ${
                idx === 1
                  ? 'border-foreground bg-foreground text-background'
                  : 'border-border bg-secondary/50'
              }`}
            >
              <div>
                <h3 className="font-playfair text-xl font-bold">{license.name}</h3>
                <p className={`text-sm mt-1 ${idx === 1 ? 'text-background/70' : 'text-muted-foreground'}`}>{license.price}</p>
              </div>
              <p className={`text-sm leading-relaxed ${idx === 1 ? 'text-background/80' : 'text-muted-foreground'}`}>
                {license.description}
              </p>
              <ul className="space-y-2.5">
                {license.features.map((f) => (
                  <li key={f.label} className="flex items-start gap-2.5 text-sm">
                    {f.included ? (
                      <Check size={15} className={`shrink-0 mt-0.5 ${idx === 1 ? 'text-background' : 'text-green-500'}`} />
                    ) : (
                      <X size={15} className={`shrink-0 mt-0.5 ${idx === 1 ? 'text-background/40' : 'text-muted-foreground/40'}`} />
                    )}
                    <span className={f.included ? '' : (idx === 1 ? 'text-background/50' : 'text-muted-foreground/50')}>
                      {f.label}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                to="/explore"
                className={`flex items-center justify-center gap-2 w-full py-3 text-sm font-semibold rounded-xl transition-opacity ${
                  idx === 1
                    ? 'bg-background text-foreground hover:opacity-90'
                    : 'bg-foreground text-background hover:opacity-90'
                }`}
              >
                Browse Photographs
                <ArrowRight size={14} />
              </Link>
            </div>
          ))}
        </div>

        {/* FAQ */}
        <div className="max-w-3xl mx-auto">
          <h2 className="font-playfair text-2xl sm:text-3xl font-bold mb-8 text-center">Frequently Asked Questions</h2>
          <div className="space-y-4">
            {faqs.map((faq) => (
              <div key={faq.q} className="bg-secondary/50 rounded-xl p-6 space-y-2">
                <h3 className="font-semibold text-sm">{faq.q}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">Still have questions about licensing?</p>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-6 py-3 bg-foreground text-background text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity"
          >
            Contact Us
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute('/licensing')({
  head: () => ({
    meta: [
      { title: 'Licensing' },
      { name: 'description', content: 'Understand the license types available for Oscar\\' },
    ],
  }),
  component: LicensingPage,
});
