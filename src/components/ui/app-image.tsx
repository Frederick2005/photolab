import { forwardRef, type ImgHTMLAttributes } from 'react'

/**
 * Drop-in replacement for next/image's most-used features (fill, sizes,
 * priority) backed by a plain <img>. We don't have Next's built-in image
 * optimizer/CDN in this stack, so this intentionally stays a thin wrapper:
 * - `fill` -> absolute inset-0 + object-cover via the caller's className
 * - `priority` -> fetchPriority="high" + eager loading (mirrors Next's LCP hint)
 * - everything else lazy-loads with async decoding by default
 *
 * If/when we put photos behind an image CDN (e.g. Supabase's render/image
 * transform endpoint), this is the single place to add responsive `srcSet`
 * generation without touching every call site.
 */
type AppImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> & {
  src: string
  alt: string
  fill?: boolean
  priority?: boolean
}

export const AppImage = forwardRef<HTMLImageElement, AppImageProps>(function AppImage(
  { fill, priority, className, style, loading, decoding, ...rest },
  ref,
) {
  return (
    <img
      ref={ref}
      loading={priority ? 'eager' : (loading ?? 'lazy')}
      decoding={decoding ?? 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
      className={fill ? `absolute inset-0 h-full w-full object-cover ${className ?? ''}` : className}
      style={style}
      {...rest}
    />
  )
})
