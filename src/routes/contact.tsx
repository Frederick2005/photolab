import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/contact')({
  component: ContactPage,
});

function ContactPage() {
  return (
    <section className="content-section narrow contact-box">
      <span className="eyebrow">CONTACT</span>
      <h1>Let’s build something lasting.</h1>
      <p>hello@photolab.studio</p>
      <p>+1 (415) 555-0147</p>
      <p>Based in San Francisco, available worldwide.</p>
    </section>
  );
}
