import { createFileRoute } from '@tanstack/react-router';
import { AppImage } from '@/components/ui/app-image';


function AboutPage() {
  return (
    <div className="page-enter">
      {/* Hero */}
      <div className="relative h-64 sm:h-96 overflow-hidden">
        <AppImage
          src="https://images.pexels.com/photos/1001435/pexels-photo-1001435.jpeg?auto=compress&cs=tinysrgb&w=1400"
          alt="About Oscar's PhotoHub"
          fill
          className="object-cover"
          priority
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
        <div className="absolute inset-0 flex items-end pb-10 px-4 sm:px-12 max-w-screen-xl mx-auto">
          <div>
            <p className="text-white/60 text-xs uppercase tracking-widest mb-2">Our Story</p>
            <h1 className="text-white font-playfair text-4xl sm:text-6xl font-bold">About Oscar</h1>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-16">
        {/* Mission */}
        <div className="space-y-5">
          <h2 className="font-playfair text-2xl sm:text-3xl font-bold">Our Mission</h2>
          <p className="text-muted-foreground leading-relaxed">
            Oscar&apos;s PhotoHub exists to connect the world&apos;s finest photography with the people and spaces that deserve it.
            We believe that living with great art changes how you see the world — and that this experience should be accessible
            to everyone who loves photography.
          </p>
          <p className="text-muted-foreground leading-relaxed">
            Every photograph in our library is selected by our curatorial team for its technical excellence, emotional resonance,
            and enduring aesthetic quality. We reject the transient and celebrate the timeless.
          </p>
        </div>

        {/* Values */}
        <div className="space-y-6">
          <h2 className="font-playfair text-2xl sm:text-3xl font-bold">What We Believe</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
              { title: 'Image First', body: 'Every design decision at Oscar\'s PhotoHub is made to serve the photograph. The interface disappears; the image remains.' },
              { title: 'Uncompromising Quality', body: 'We use only the finest archival materials for our prints — the same standards as the world\'s leading art galleries.' },
              { title: 'Fair to Photographers', body: 'We believe photographers deserve fair compensation. Our licensing model is transparent, generous, and designed to support long careers.' },
              { title: 'Built for Permanence', body: 'We\'re not building for trends. The photographs we sell today will still be hanging beautifully in fifty years.' },
            ].map(({ title, body }) => (
              <div key={title} className="bg-secondary rounded-2xl p-6 space-y-2">
                <h3 className="font-semibold text-sm">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Philosophy */}
        <div className="space-y-5 border-t border-border pt-12">
          <h2 className="font-playfair text-2xl sm:text-3xl font-bold">Photography Philosophy</h2>
          <blockquote className="border-l-2 border-foreground pl-6 py-1">
            <p className="font-playfair text-xl italic text-muted-foreground leading-relaxed">
              &ldquo;The best photographs are not taken — they are found. Patience, light, and an eye trained to see
              what others walk past.&rdquo;
            </p>
          </blockquote>
          <p className="text-muted-foreground leading-relaxed">
            We celebrate photography in all its forms: from the technically precise to the deeply intuitive. Our collection
            spans continents, genres, and approaches — united only by the quality of seeing.
          </p>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute('/about')({
  head: () => ({
    meta: [
      { title: 'About' },
      { name: 'description', content: "The story behind Oscar's PhotoHub — our mission, philosophy, and values." },
    ],
  }),
  component: AboutPage,
});
