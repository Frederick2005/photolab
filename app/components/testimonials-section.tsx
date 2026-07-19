const testimonials = [
  {
    body: 'The print quality is extraordinary. My Aurora photo is now the centrepiece of our living room — guests always ask where I got it.',
    author: 'Sarah M.',
    location: 'London, UK',
    rating: 5,
  },
  {
    body: 'I purchased the digital download for a commercial project. Licensing was clear, support was fast, and the resolution was breathtaking.',
    author: 'David K.',
    location: 'New York, USA',
    rating: 5,
  },
  {
    body: 'The walnut frame is impeccably made. It arrived perfectly packaged and the mounting hardware was included. A genuinely premium experience.',
    author: 'Emilia R.',
    location: 'Berlin, Germany',
    rating: 5,
  },
];

export default function TestimonialsSection() {
  return (
    <section className="max-w-screen-xl mx-auto px-4 sm:px-6 py-20">
      <div className="text-center mb-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">
          Customer Stories
        </p>
        <h2 className="font-playfair text-3xl sm:text-4xl font-bold">What Collectors Say</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {testimonials.map((t) => (
          <div key={t.author} className="bg-secondary rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex gap-0.5">
              {Array.from({ length: t.rating }).map((_, i) => (
                <svg key={i} className="w-4 h-4 fill-amber-400" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              ))}
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground italic">
              &ldquo;{t.body}&rdquo;
            </p>
            <div>
              <p className="text-sm font-semibold">{t.author}</p>
              <p className="text-xs text-muted-foreground">{t.location}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
