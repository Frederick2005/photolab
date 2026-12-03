import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { AppImage } from '@/components/ui/app-image';
import { Link } from '@tanstack/react-router';
import { useCart } from '@/lib/cart-store';
import { useWishlist } from '@/lib/wishlist-store';
import type { Photo, Frame, PrintSize, LicenseOption } from '@/lib/types';
import PhotoCard from '@/components/photo-card';
import {
  ShoppingBag, Heart, ZoomIn, MapPin, Camera, Aperture, Clock, Layers,
  ArrowLeft, Download, Package, Award, Share2, Info, Check
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = {
  photo: Photo;
  frames: Frame[];
  sizes: PrintSize[];
  licenses?: LicenseOption[];
  related: Photo[];
};

const ROOM_PREVIEWS = [
  { label: 'Living Room', bg: 'bg-stone-100 dark:bg-stone-900', wall: 'bg-stone-200 dark:bg-stone-800' },
  { label: 'Bedroom', bg: 'bg-slate-100 dark:bg-slate-900', wall: 'bg-slate-200 dark:bg-slate-800' },
  { label: 'Office', bg: 'bg-zinc-100 dark:bg-zinc-900', wall: 'bg-zinc-200 dark:bg-zinc-800' },
  { label: 'Gallery', bg: 'bg-neutral-900', wall: 'bg-neutral-800' },
];

const LICENSE_OPTS = [
  { value: 'personal', label: 'Personal License', price: 0, desc: 'For personal, non-commercial use.' },
  { value: 'commercial', label: 'Commercial License', price: 149, desc: 'For commercial projects, ads, products.' },
  { value: 'editorial', label: 'Editorial License', price: 49, desc: 'For editorial and journalistic use.' },
];

export default function PhotoDetailClient({ photo, frames, sizes, licenses, related }: Props) {
  const { addItem } = useCart();
  const { toggle, isWishlisted } = useWishlist();
  const [tab, setTab] = useState<'digital' | 'print'>('print');
  const [selectedFrame, setSelectedFrame] = useState<Frame>(frames[1] || frames[0]);
  const [selectedSize, setSelectedSize] = useState<PrintSize>(sizes[1] || sizes[0]);
  const [license, setLicense] = useState('personal');
  const [roomIdx, setRoomIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [shared, setShared] = useState(false);

  function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ title: photo.title, text: `${photo.title} by ${photo.photographer}`, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    }
  }
  const [imgLoaded, setImgLoaded] = useState(false);

  const licenseOpts = licenses?.length
    ? licenses.map((l) => ({ value: l.slug, label: l.name, price: l.price_modifier, desc: l.description ?? '' }))
    : LICENSE_OPTS;
  const licenseOpt = licenseOpts.find((l) => l.value === license) ?? licenseOpts[0];

  // Count the view once per page load (fire-and-forget; failures are irrelevant to the visitor).
  useEffect(() => {
    api(`/api/photos/${encodeURIComponent(photo.slug)}/view`, { method: 'POST' }).catch(() => {});
  }, [photo.slug]);
  const printPrice = photo.price_print + (selectedFrame?.price_modifier || 0) + (selectedSize?.price_modifier || 0);
  const digitalPrice = photo.price_digital + licenseOpt.price;

  function handleAddToCart() {
    const item = tab === 'print'
      ? {
          id: `${photo.id}-print-${selectedFrame?.id}-${selectedSize?.id}`,
          photoId: photo.id,
          title: photo.title,
          imageUrl: photo.thumb_url || photo.image_url,
          photographer: photo.photographer,
          productType: 'print' as const,
          frameId: selectedFrame?.id,
          frameSlug: selectedFrame?.slug,
          frameName: selectedFrame?.name,
          sizeId: selectedSize?.id,
          sizeName: selectedSize?.label,
          license: 'personal',
          quantity: 1,
          unitPrice: printPrice,
        }
      : {
          id: `${photo.id}-digital-${license}`,
          photoId: photo.id,
          title: photo.title,
          imageUrl: photo.thumb_url || photo.image_url,
          photographer: photo.photographer,
          productType: 'digital' as const,
          license,
          quantity: 1,
          unitPrice: digitalPrice,
        };
    addItem(item);
  }

  const room = ROOM_PREVIEWS[roomIdx];

  return (
    <div className="page-enter">
      {/* Breadcrumb */}
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 pt-4 pb-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground transition-colors">Home</Link>
          <span>/</span>
          <Link to="/explore" className="hover:text-foreground transition-colors">Explore</Link>
          <span>/</span>
          <span className="text-foreground truncate max-w-xs">{photo.title}</span>
        </div>
      </div>

      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 xl:gap-16">

          {/* ─── Left: Image ─────────────────────────────────── */}
          <div className="space-y-4">
            {/* Main image */}
            <div
              className="relative overflow-hidden rounded-2xl bg-secondary cursor-zoom-in group"
              onClick={() => setZoomOpen(true)}
            >
              <div className={cn('w-full', photo.orientation === 'portrait' ? 'aspect-[2/3]' : photo.orientation === 'square' ? 'aspect-square' : 'aspect-[4/3]')}>
                {!imgLoaded && <div className="absolute inset-0 skeleton" />}
                <AppImage
                  src={photo.medium_url || photo.image_url}
                  alt={photo.alt_text || photo.title}
                  fill
                  className={cn('object-cover transition-opacity duration-500', imgLoaded ? 'opacity-100' : 'opacity-0')}
                  onLoad={() => setImgLoaded(true)}
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
              </div>
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-black/10">
                <div className="p-3 bg-black/40 backdrop-blur-sm rounded-full">
                  <ZoomIn size={18} className="text-white" />
                </div>
              </div>
            </div>

            {/* Room preview */}
            <div className="rounded-2xl overflow-hidden border border-border">
              <div className="flex items-center justify-between px-4 py-2.5 bg-secondary border-b border-border">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Room Preview</span>
                <div className="flex gap-1">
                  {ROOM_PREVIEWS.map((r, i) => (
                    <button
                      key={r.label}
                      onClick={() => setRoomIdx(i)}
                      className={cn(
                        'px-2.5 py-1 text-[10px] font-medium rounded-md transition-colors',
                        roomIdx === i ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-border'
                      )}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className={cn('relative h-48 sm:h-60 flex items-center justify-center', room.bg)}>
                {/* Mock wall section */}
                <div className={cn('absolute top-0 inset-x-0 h-3/4', room.wall)} />
                {/* Mock floor */}
                <div className={cn('absolute bottom-0 inset-x-0 h-1/4', room.bg)} />
                {/* Artwork */}
                <div className="relative z-10 shadow-2xl"
                  style={{
                    width: photo.orientation === 'portrait' ? '80px' : photo.orientation === 'square' ? '100px' : '140px',
                    height: photo.orientation === 'portrait' ? '120px' : photo.orientation === 'square' ? '100px' : '100px',
                  }}
                >
                  {selectedFrame && selectedFrame.slug !== 'no-frame' && (
                    <div
                      className="absolute -inset-2 rounded-sm"
                      style={{
                        background:
                          selectedFrame.slug === 'black' ? '#111' :
                          selectedFrame.slug === 'white' ? '#f5f5f5' :
                          selectedFrame.slug === 'natural-oak' ? '#d4a96a' :
                          selectedFrame.slug === 'walnut' ? '#5c3317' :
                          selectedFrame.slug === 'metal' ? '#9ca3af' :
                          selectedFrame.slug === 'floating' ? '#1a1a1a' : '#111',
                      }}
                    />
                  )}
                  <div className="relative overflow-hidden w-full h-full">
                    <AppImage
                      src={photo.thumb_url || photo.image_url}
                      alt={photo.title}
                      fill
                      className="object-cover"
                      sizes="200px"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* EXIF */}
            {(photo.camera || photo.location) && (
              <div className="bg-secondary rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-3 gap-4">
                {photo.location && (
                  <div className="flex items-start gap-2">
                    <MapPin size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Location</p>
                      <p className="text-xs font-medium mt-0.5">{photo.location}{photo.country ? `, ${photo.country}` : ''}</p>
                    </div>
                  </div>
                )}
                {photo.camera && (
                  <div className="flex items-start gap-2">
                    <Camera size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Camera</p>
                      <p className="text-xs font-medium mt-0.5">{photo.camera}</p>
                    </div>
                  </div>
                )}
                {photo.lens && (
                  <div className="flex items-start gap-2">
                    <Aperture size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Lens</p>
                      <p className="text-xs font-medium mt-0.5">{photo.lens}</p>
                    </div>
                  </div>
                )}
                {photo.shutter_speed && (
                  <div className="flex items-start gap-2">
                    <Clock size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Shutter</p>
                      <p className="text-xs font-medium mt-0.5">{photo.shutter_speed}</p>
                    </div>
                  </div>
                )}
                {photo.aperture && (
                  <div className="flex items-start gap-2">
                    <Layers size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Aperture</p>
                      <p className="text-xs font-medium mt-0.5">{photo.aperture}</p>
                    </div>
                  </div>
                )}
                {photo.iso && (
                  <div className="flex items-start gap-2">
                    <Info size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">ISO</p>
                      <p className="text-xs font-medium mt-0.5">{photo.iso}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ─── Right: Purchase ─────────────────────────────── */}
          <div className="space-y-6">
            {/* Title + meta */}
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  {photo.is_limited && (
                    <div className="flex items-center gap-1 text-amber-500 text-xs font-semibold mb-2">
                      <Award size={12} /> Limited Edition
                    </div>
                  )}
                  <h1 className="font-playfair text-3xl sm:text-4xl font-bold leading-tight">{photo.title}</h1>
                  <p className="text-muted-foreground text-sm mt-1">by {photo.photographer}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => toggle(photo.id)}
                    aria-label={isWishlisted(photo.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                    className="p-2 rounded-full border border-border hover:bg-secondary transition-colors"
                  >
                    <Heart size={16} className={cn(isWishlisted(photo.id) && 'fill-red-400 text-red-400')} />
                  </button>
                  <button
                    onClick={handleShare}
                    aria-label="Share"
                    className="p-2 rounded-full border border-border hover:bg-secondary transition-colors"
                  >
                    {shared ? <Check size={16} className="text-green-500" /> : <Share2 size={16} />}
                  </button>
                </div>
              </div>
              {photo.description && (
                <p className="text-sm text-muted-foreground leading-relaxed mt-4">{photo.description}</p>
              )}
            </div>

            {/* Tab selector */}
            <div className="flex gap-1 bg-secondary p-1 rounded-xl w-fit">
              {[
                { key: 'print', label: 'Framed Print', icon: Package },
                { key: 'digital', label: 'Digital Download', icon: Download },
              ].map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => setTab(key as 'print' | 'digital')}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all',
                    tab === key ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>

            {/* Print options */}
            {tab === 'print' && (
              <div className="space-y-5">
                {/* Size */}
                <div>
                  <p className="text-sm font-semibold mb-2.5">Print Size</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {sizes.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setSelectedSize(s)}
                        className={cn(
                          'px-3 py-2.5 rounded-lg border text-left transition-all text-sm',
                          selectedSize?.id === s.id
                            ? 'border-foreground bg-foreground/5'
                            : 'border-border hover:border-foreground/40'
                        )}
                      >
                        <p className="font-medium text-xs leading-tight">{s.label}</p>
                        {s.price_modifier > 0 && (
                          <p className="text-[10px] text-muted-foreground mt-0.5">+${s.price_modifier}</p>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Frame */}
                <div>
                  <p className="text-sm font-semibold mb-2.5">Frame Style</p>
                  <div className="flex flex-wrap gap-2">
                    {frames.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setSelectedFrame(f)}
                        title={f.name}
                        className={cn(
                          'relative px-3.5 py-2 rounded-lg border text-xs font-medium transition-all',
                          selectedFrame?.id === f.id
                            ? 'border-foreground bg-foreground/5'
                            : 'border-border hover:border-foreground/40'
                        )}
                      >
                        {f.name}
                        {f.price_modifier > 0 && (
                          <span className="text-[10px] text-muted-foreground ml-1">+${f.price_modifier}</span>
                        )}
                      </button>
                    ))}
                  </div>
                  {selectedFrame?.description && (
                    <p className="text-xs text-muted-foreground mt-2">{selectedFrame.description}</p>
                  )}
                </div>

                {/* Price + CTA */}
                <div className="pt-4 border-t border-border space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm text-muted-foreground">Print price</span>
                    <span className="font-playfair text-3xl font-bold">${printPrice.toFixed(2)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Includes museum-quality archival print + {selectedFrame?.slug === 'no-frame' ? 'no frame' : `${selectedFrame?.name} frame`}.
                    Free shipping on orders over $150.
                  </p>
                  <button
                    onClick={handleAddToCart}
                    className="w-full flex items-center justify-center gap-2 bg-foreground text-background font-semibold py-4 rounded-xl hover:opacity-90 transition-opacity"
                  >
                    <ShoppingBag size={16} />
                    Add to Cart — ${printPrice.toFixed(2)}
                  </button>
                </div>
              </div>
            )}

            {/* Digital options */}
            {tab === 'digital' && (
              <div className="space-y-5">
                <div>
                  <p className="text-sm font-semibold mb-2.5">License Type</p>
                  <div className="space-y-2">
                    {licenseOpts.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setLicense(opt.value)}
                        className={cn(
                          'w-full flex items-center justify-between px-4 py-3.5 rounded-xl border text-left transition-all',
                          license === opt.value
                            ? 'border-foreground bg-foreground/5'
                            : 'border-border hover:border-foreground/30'
                        )}
                      >
                        <div>
                          <p className="text-sm font-semibold">{opt.label}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
                        </div>
                        <span className="text-sm font-semibold shrink-0 ml-4">
                          {opt.price === 0 ? 'Included' : `+$${opt.price}`}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-secondary rounded-xl p-4 space-y-2">
                  <p className="text-xs font-semibold">What you receive:</p>
                  {['Full resolution TIFF + JPEG files', 'Multiple colour profiles (sRGB / AdobeRGB)', 'Instant download link via email', 'Download history in your account'].map((item) => (
                    <div key={item} className="flex items-center gap-2 text-xs text-muted-foreground">
                      <div className="w-1 h-1 rounded-full bg-muted-foreground" />
                      {item}
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-border space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm text-muted-foreground">Digital price</span>
                    <span className="font-playfair text-3xl font-bold">${digitalPrice.toFixed(2)}</span>
                  </div>
                  <button
                    onClick={handleAddToCart}
                    className="w-full flex items-center justify-center gap-2 bg-foreground text-background font-semibold py-4 rounded-xl hover:opacity-90 transition-opacity"
                  >
                    <Download size={16} />
                    Buy Download — ${digitalPrice.toFixed(2)}
                  </button>
                </div>
              </div>
            )}

            {/* Tags */}
            {photo.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {photo.tags.map((tag) => (
                  <Link
                    key={tag}
                    to="/explore" search={{ q: tag }}
                    className="px-2.5 py-1 text-xs bg-secondary border border-border rounded-full text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors capitalize"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Related photos */}
        {related.length > 0 && (
          <div className="mt-20">
            <h2 className="font-playfair text-2xl font-bold mb-6">You might also like</h2>
            <div className="masonry-grid">
              {related.map((photo) => (
                <PhotoCard key={photo.id} photo={photo} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Zoom lightbox */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setZoomOpen(false)}
        >
          <div className="relative max-w-5xl max-h-full w-full h-full flex items-center justify-center">
            <AppImage
              src={photo.image_url}
              alt={photo.title}
              fill
              className="object-contain"
              sizes="100vw"
            />
          </div>
          <button
            onClick={() => setZoomOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
