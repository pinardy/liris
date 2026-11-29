import { useEffect, useRef, useState } from 'react'
import { useAsync } from '../../hooks/useAsync'
import { composerBySlug, composerImageUrl, type PortraitSize } from '../../lib/composers'
import { fetchSummary } from '../../services/wikipedia'

interface Props {
  slug: string
  /** Used for the initials fallback and the alt text. */
  name: string
  /** Sizing classes for the circle, e.g. 'size-11' or 'size-40 sm:size-48'. */
  className?: string
  /** 'large' only for hero-sized circles; everything else shares 'small'. */
  size?: PortraitSize
}

/**
 * Round composer portrait that fades in over an initials placeholder, falling
 * back to the initials permanently if there's no image or it fails to load.
 * Curated composers without a bundled portrait borrow their Wikipedia
 * article's lead image (same cache key as the page blurb, so it's one fetch).
 * Portraits are cropped from the top, since faces sit high in most paintings.
 */
export default function ComposerAvatar({
  slug,
  name,
  className = 'size-11',
  size = 'small',
}: Props) {
  const curated = composerImageUrl(slug, size)
  const composer = curated ? undefined : composerBySlug(slug)
  const wiki = useAsync(
    () => (composer ? fetchSummary(composer.name) : Promise.resolve(null)),
    [slug],
    composer !== undefined,
    composer ? `wiki:composer:${slug}` : undefined,
  )
  const src = curated ?? wiki.data?.thumbnail

  const imgRef = useRef<HTMLImageElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
    const img = imgRef.current
    setLoaded(Boolean(img?.complete && img.naturalWidth > 0))
  }, [src])

  return (
    <span
      className={`@container relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-indigo-800 to-zinc-800 ${className}`}
    >
      {/* Sized from the circle (container units), not the page font: the
          initials stay legible from a 24px chip to a 192px hero. */}
      <span className="select-none font-bold text-indigo-200/90 text-[36cqw]">
        {name.slice(0, 2)}
      </span>
      {src && !failed && (
        <img
          ref={imgRef}
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`absolute inset-0 size-full object-cover object-top transition-opacity duration-500 ease-out motion-reduce:transition-none ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </span>
  )
}
