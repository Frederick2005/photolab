import { Link, createFileRoute } from '@tanstack/react-router';


const sections = [
  {
    title: 'Acceptance of Terms',
    body: [
      'By accessing or using Oscar\'s PhotoHub, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our site.',
      'We may revise these terms at any time. Continued use of the site after changes constitutes acceptance of the updated terms.',
    ],
  },
  {
    title: 'Account Registration',
    body: [
      'To purchase photographs and access your order history, you must create an account. You agree to provide accurate, complete information and to keep your account credentials secure.',
      'You are responsible for all activity that occurs under your account. If you suspect unauthorised access, contact us immediately.',
    ],
  },
  {
    title: 'Purchases & Payments',
    body: [
      'All prices are listed in US dollars. We process payments through Flutterwave, which supports mobile money and card payments. Your payment is handled securely by Flutterwave; we do not store your card details.',
      'When you place an order, you authorise us to charge your selected payment method for the full amount, including any applicable taxes and shipping fees.',
    ],
  },
  {
    title: 'Digital Downloads',
    body: [
      'Upon successful payment, you will receive access to download your purchased digital photographs. Downloads are available through your account page and remain accessible for the lifetime of your account.',
      'Digital downloads are licensed, not sold. The license you purchase determines how you may use the photograph. See our Licensing page for full details.',
    ],
  },
  {
    title: 'Print Orders',
    body: [
      'Print orders are produced using archival-quality materials and are typically shipped within 5-10 business days. Shipping times vary by destination.',
      'If your print arrives damaged, contact us within 14 days of delivery with photographic evidence, and we will arrange a replacement at no cost.',
    ],
  },
  {
    title: 'Refund Policy',
    body: [
      'Due to the digital nature of downloadable products, we do not offer refunds for digital purchases once the download has been accessed.',
      'Print orders may be refunded if cancelled before production begins. If your print arrives damaged or defective, we will replace it free of charge.',
    ],
  },
  {
    title: 'Intellectual Property',
    body: [
      'All photographs on this site are protected by copyright. The photographers retain ownership of their work. Your purchase grants you a license to use the photograph as specified — it does not transfer ownership of the copyright.',
      'For full details on what you may and may not do with purchased photographs, see our Licensing and Copyright pages.',
    ],
  },
  {
    title: 'Prohibited Conduct',
    body: [
      'You agree not to: resell or redistribute downloaded photographs, use photographs beyond the scope of your purchased license, scrape or bulk-download content from the site, attempt to gain unauthorised access to our systems, or use the site for any unlawful purpose.',
    ],
  },
  {
    title: 'Limitation of Liability',
    body: [
      'Oscar\'s PhotoHub is provided "as is" without warranty of any kind. We are not liable for indirect, incidental, or consequential damages arising from your use of the site or purchased products.',
      'Our maximum liability for any claim related to a purchase is limited to the amount you paid for that purchase.',
    ],
  },
  {
    title: 'Governing Law',
    body: [
      'These terms are governed by the laws of the United Kingdom. Any disputes shall be resolved in the courts of the United Kingdom.',
    ],
  },
  {
    title: 'Contact',
    body: [
      'If you have questions about these Terms of Service, please contact us at hello@luminalibrary.com or through our contact page.',
    ],
  },
];

function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 page-enter">
      <div className="mb-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Legal</p>
        <h1 className="font-playfair text-3xl sm:text-4xl font-bold">Terms of Service</h1>
        <p className="text-sm text-muted-foreground mt-3">Last updated: July 14, 2026</p>
      </div>

      <div className="space-y-10">
        {sections.map((section, idx) => (
          <section key={idx} className="space-y-3">
            <h2 className="font-playfair text-xl font-bold">{section.title}</h2>
            {section.body.map((para, i) => (
              <p key={i} className="text-sm text-muted-foreground leading-relaxed">
                {para.includes('Licensing page') ? (
                  <>
                    {para.split('Licensing page')[0]}
                    <Link to="/licensing" className="text-foreground underline underline-offset-4 hover:opacity-70">Licensing page</Link>
                    {para.split('Licensing page')[1]}
                  </>
                ) : para.includes('Copyright pages') ? (
                  <>
                    {para.split('Copyright pages')[0]}
                    <Link to="/copyright" className="text-foreground underline underline-offset-4 hover:opacity-70">Copyright pages</Link>
                    {para.split('Copyright pages')[1]}
                  </>
                ) : para.includes('contact page') ? (
                  <>
                    {para.split('contact page')[0]}
                    <Link to="/contact" className="text-foreground underline underline-offset-4 hover:opacity-70">contact page</Link>
                    {para.split('contact page')[1]}
                  </>
                ) : (
                  para
                )}
              </p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

export const Route = createFileRoute('/terms')({
  head: () => ({
    meta: [
      { title: 'Terms of Service' },
      { name: 'description', content: 'The terms and conditions governing your use of Oscar\\' },
    ],
  }),
  component: TermsPage,
});
