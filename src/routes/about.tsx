import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/about')({
  component: AboutPage,
});

function AboutPage() {
  return (
    <section className="content-section narrow">
      <span className="eyebrow">ABOUT THE STUDIO</span>
      <h1>We photograph the quiet drama of everyday life.</h1>
      <p>
        Photolab began as a small studio practice devoted to stillness, texture, and honest light.
        Today we create editorial images for brands, galleries, and private collectors who want work
        that feels personal, immersive, and enduring.
      </p>
      <p>
        Our process blends scouting, fieldwork, and post-production to build visual stories that stay
        with their audience long after a single glance.
      </p>
    </section>
  );
}
