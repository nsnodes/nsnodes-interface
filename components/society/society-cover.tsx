import Image from 'next/image';
import { getSocietyMedia } from '@/lib/society-media';

/**
 * Cover banner for society detail pages.
 * Uses public/societies/<slug>-cover.<ext> automatically (see
 * scripts/build-society-media.mjs). Shown at 3:1, cropped to fill.
 */
interface SocietyCoverProps {
  slug: string;
  name?: string;
}

export function SocietyCover({ slug, name }: SocietyCoverProps) {
  const src = getSocietyMedia(slug).cover;

  if (!src) return null;

  return (
    <div className="relative w-full overflow-hidden border-b-2 border-border">
      <div className="relative w-full" style={{ aspectRatio: '3 / 1' }}>
        <Image
          src={src}
          alt={name ? `${name} cover image` : ''}
          fill
          className="object-cover object-center"
          priority
          sizes="(max-width: 1152px) 100vw, 1152px"
        />
      </div>
    </div>
  );
}
