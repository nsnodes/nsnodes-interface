import type { Metadata } from 'next';
import { getSocieties } from '@/lib/actions/societies';
import { parseSocietyLocation } from '@/lib/data/map/society-locations';
import { societyNameToSlug } from '@/lib/utils/slug';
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

  const mapSocieties: MapSociety[] = societies.map((s) => {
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
      scalability: s.scalability,
      autonomy: s.autonomy,
      qol: s.qol,
      belonging: s.belonging,
      economic: s.economic,
    };
  });

  return <WorldMapClient societies={mapSocieties} />;
}
