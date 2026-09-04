import { useState, useEffect } from 'react';
import { AppImage } from '@/components/ui/app-image';
import { Link } from '@tanstack/react-router';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type { Photo } from '@/lib/supabase';

const heroImages = [
  'https://images.pexels.com/photos/1933239/pexels-photo-1933239.jpeg',
  'https://images.pexels.com/photos/417173/pexels-photo-417173.jpeg',
  'https://images.pexels.com/photos/1001435/pexels-photo-1001435.jpeg',
];

export default function HeroSection({ hero }: { hero: Photo | null }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setFading(true);
      setTimeout(() => {
        setCurrentIndex((i) => (i + 1) % heroImages.length);
        setFading(false);
      }, 600);
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  const bgSrc = heroImages[currentIndex];

  return (
    <section className="relative h-screen min-h-[600px] max-h-[900px] flex items-center justify-center overflow-hidden">
      {/* Background */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${fading ? 'opacity-0' : 'opacity-100'}`}
      >
        <AppImage
          src={bgSrc}
          alt="Hero photograph"
          fill
          className="object-cover"
          priority
          sizes="100vw"
        />
      </div>

      {/* Gradient overlays */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/20" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-transparent" />

      {/* Content */}
      <div className="relative z-10 text-white text-center px-4 max-w-4xl mx-auto space-y-6">
        <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.2em] uppercase text-white/70 border border-white/20 rounded-full px-4 py-1.5">
          Fine Art Photography Marketplace
        </div>

        <h1 className="font-playfair text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-bold leading-[1.05] tracking-tight">
          Photography<br />
          <span className="font-light italic">worth living with.</span>
        </h1>

        <p className="text-white/75 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed font-light">
          Discover museum-quality fine art photography. Available as digital downloads
          or professionally framed prints — ready to transform any space.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <Link
            to="/explore"
            className="group flex items-center gap-2 bg-white text-black font-semibold text-sm px-7 py-3.5 rounded-full hover:bg-white/90 transition-all duration-200 shadow-lg"
          >
            Explore the Gallery
            <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link
            to="/collections"
            className="flex items-center gap-2 border border-white/40 text-white font-medium text-sm px-7 py-3.5 rounded-full hover:bg-white/10 transition-all duration-200"
          >
            View Collections
          </Link>
        </div>

        {/* Dot indicators */}
        <div className="flex items-center justify-center gap-2 pt-4">
          {heroImages.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentIndex(i)}
              className={`rounded-full transition-all duration-300 ${
                i === currentIndex ? 'w-6 h-1.5 bg-white' : 'w-1.5 h-1.5 bg-white/40'
              }`}
              aria-label={`Hero slide ${i + 1}`}
            />
          ))}
        </div>
      </div>

      {/* Scroll cue */}
      <div className="absolute bottom-8 inset-x-0 flex justify-center">
        <div className="flex flex-col items-center gap-1.5 text-white/50 animate-bounce">
          <span className="text-[10px] tracking-[0.15em] uppercase">Scroll</span>
          <ChevronDown size={16} />
        </div>
      </div>
    </section>
  );
}
