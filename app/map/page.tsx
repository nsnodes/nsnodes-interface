import type { Metadata } from 'next';
import { getSocieties } from '@/lib/actions/societies';
import { parseSocietyLocation } from '@/lib/data/map/society-locations';
import { societyNameToSlug } from '@/lib/utils/slug';
import { scoreSocieties } from '@/lib/data/map/characters';
import { WorldMapClient, type MapSociety } from '@/components/map/world-map-client';

export const metadata: Metadata = {
  // Unlinked while the team reviews it: reachable by URL only
  robots: { index: false, follow: false },
  title: 'Network Society Map | nsnodes.com',
  description:
    'Find the right place for you: see where network societies are based, filter by type, and compare host countries on regulation, corruption and rule of law.',
};

export const revalidate = 3600;

export default async function MapPage() {
  const societies = await getSocieties();

  // Worked out here so the raw community scores stay on the server
  const sliders = scoreSocieties(societies);

  const mapSocieties: MapSociety[] = societies.map((s, i) => {
    const { countries, regions } = parseSocietyLocation(s.location);
    return {
      name: s.name,
      slug: societyNameToSlug(s.name),
      icon: s.icon ?? null,
      location: s.location ?? '',
      countries,
      regions,
      type: s.type,
      category: (s.category ?? '').trim() || 'Uncategorised',
      sliders: sliders[i],
    };
  });

  return <WorldMapClient societies={mapSocieties} />;
}
