import { Link, createFileRoute } from '@tanstack/react-router';


const sections = [
  {
    title: 'Information We Collect',
    body: [
      'When you create an account, we collect your name, email address, and a password (stored as a secure hash). When you place an order, we collect your billing and shipping details, including your name, address, and payment information.',
      'We also automatically collect certain technical data when you visit our site, including your IP address, browser type, device information, and pages visited. This data is used for security, analytics, and site improvement.',
    ],
  },
  {
    title: 'How We Use Your Information',
    body: [
      'We use your information to process orders, deliver digital downloads, ship prints, communicate with you about your orders, and provide customer support. Your account information allows us to maintain your purchase history and wishlist.',
      'We may also use your email address to send you important notifications about your account, orders, and policy changes. You can opt out of marketing communications at any time without affecting transactional emails.',
    ],
  },
  {
    title: 'Data Storage & Security',
    body: [
      'Your data is stored securely using Supabase, our database and authentication provider. Passwords are hashed using industry-standard algorithms and are never stored in plain text.',
      'All data in transit is encrypted using TLS/SSL. We do not store full payment card details — payment processing is handled by our payment provider, Flutterwave, which processes mobile money and card transactions securely on their infrastructure.',
    ],
  },
  {
    title: 'Cookies & Local Storage',
    body: [
      'We use cookies and browser local storage to remember your theme preference (light or dark mode), maintain your shopping cart between visits, and save your wishlist. These are stored locally on your device and are not transmitted to our servers.',
      'For more details, please read our Cookie Policy.',
    ],
  },
  {
    title: 'Third-Party Services',
    body: [
      'We use the following third-party services to operate our site:',
      'Supabase — database hosting and user authentication. Your account credentials and order data are stored here.',
      'Flutterwave — payment processing for mobile money and card payments. Flutterwave handles your payment information directly; we do not see or store your card details.',
    ],
  },
  {
    title: 'Your Rights',
    body: [
      'You have the right to access, correct, or delete your personal data. You can view and update your account information from your account page. You can request deletion of your account and associated data by contacting us.',
      'You may also withdraw consent for marketing communications at any time by clicking the unsubscribe link in any marketing email.',
    ],
  },
  {
    title: 'Data Retention',
    body: [
      'We retain your account information for as long as your account is active. Order records are retained for the period required by law for accounting and tax purposes. Wishlist and cart data is stored locally on your device and is removed when you clear your browser data.',
    ],
  },
  {
    title: 'Children\'s Privacy',
    body: [
      'Our services are not directed at children under 16, and we do not knowingly collect personal information from children under 16. If you believe we have collected information from a child, please contact us so we can delete it.',
    ],
  },
  {
    title: 'Changes to This Policy',
    body: [
      'We may update this Privacy Policy from time to time. We will notify you of significant changes by posting a notice on our site or sending an email. The effective date below indicates when this policy was last revised.',
    ],
  },
  {
    title: 'Contact Us',
    body: [
      'If you have questions about this Privacy Policy or how we handle your data, please contact us at hello@luminalibrary.com or through our contact page.',
    ],
  },
];

function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 page-enter">
      <div className="mb-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Legal</p>
        <h1 className="font-playfair text-3xl sm:text-4xl font-bold">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground mt-3">Last updated: July 14, 2026</p>
      </div>

      <div className="space-y-10">
        {sections.map((section, idx) => (
          <section key={idx} className="space-y-3">
            <h2 className="font-playfair text-xl font-bold">{section.title}</h2>
            {section.body.map((para, i) => (
              <p key={i} className="text-sm text-muted-foreground leading-relaxed">
                {para.includes('Cookie Policy') ? (
                  <>
                    {para.split('Cookie Policy')[0]}
                    <Link to="/cookies" className="text-foreground underline underline-offset-4 hover:opacity-70">Cookie Policy</Link>
                    {para.split('Cookie Policy')[1]}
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

export const Route = createFileRoute('/privacy')({
  head: () => ({
    meta: [
      { title: 'Privacy Policy' },
      { name: 'description', content: 'How Oscar\\' },
    ],
  }),
  component: PrivacyPage,
});
