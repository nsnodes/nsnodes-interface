import media from '@/lib/data/society-media.json';

export interface SocietyMedia {
  cover?: string;
  thumb?: string;
}

const MEDIA = media as Record<string, SocietyMedia>;

/** Cover and thumbnail paths for a society slug (generated at build time). */
export function getSocietyMedia(slug: string): SocietyMedia {
  return MEDIA[slug] ?? {};
}
