import { Link, createFileRoute } from '@tanstack/react-router';

const collections = [
  { title: 'Desert Light', category: 'Editorial', accent: '#f6b26b' },
  { title: 'Ocean Tides', category: 'Travel', accent: '#76b7c5' },
  { title: 'Forest Silence', category: 'Nature', accent: '#79b37d' },
  { title: 'Urban Frames', category: 'City', accent: '#c9a7ff' },
];

const featured = [
  { title: 'Golden Hour', price: '$240' },
  { title: 'Glass Coast', price: '$320' },
  { title: 'Night Bloom', price: '$280' },
  { title: 'Quiet Steps', price: '$210' },
];

export const Route = createFileRoute('/')({
  component: HomePage,
});

function HomePage() {
  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">FINELY CURATED</span>
          <h1>Original photography for modern living.</h1>
          <p>
            Discover gallery-grade prints, collectible editions, and immersive stories from our
            latest photographic journeys.
          </p>
          <div className="cta-row">
            <Link to="/contact" className="primary-button">
              Book a session
            </Link>
            <Link to="/about" className="secondary-button">
              Explore the studio
            </Link>
          </div>
        </div>
        <div className="hero-card">
          <div className="hero-image" aria-hidden="true" />
          <div className="hero-meta">
            <strong>Featured collection</strong>
            <span>Open skies / Volume 04</span>
          </div>
        </div>
      </section>

      <section className="stats-grid" aria-label="Studio stats">
        <div>
          <strong>12k+</strong>
          <span>prints shipped</span>
        </div>
        <div>
          <strong>85+</strong>
          <span>global edits</span>
        </div>
        <div>
          <strong>4.9/5</strong>
          <span>average review</span>
        </div>
        <div>
          <strong>24h</strong>
          <span>dispatch window</span>
        </div>
      </section>

      <section className="content-section">
        <div className="section-heading">
          <span className="eyebrow">COLLECTIONS</span>
          <h2>Curated stories from the field.</h2>
        </div>

        <div className="card-grid">
          {collections.map((collection) => (
            <article key={collection.title} className="collection-card">
              <div className="thumb" style={{ background: collection.accent }} />
              <span>{collection.category}</span>
              <h3>{collection.title}</h3>
            </article>
          ))}
        </div>
      </section>

      <section className="content-section">
        <div className="section-heading">
          <span className="eyebrow">FEATURED WORK</span>
          <h2>Shop the latest releases.</h2>
        </div>

        <div className="product-grid">
          {featured.map((item) => (
            <article key={item.title} className="product-card">
              <div className="product-visual" aria-hidden="true" />
              <h3>{item.title}</h3>
              <div className="product-row">
                <span>Limited edition</span>
                <strong>{item.price}</strong>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
