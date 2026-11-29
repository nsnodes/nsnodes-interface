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
    'See where network societies and startup cities are based, then compare host countries on regulation, corruption, rule of law, tax, passports and crypto laws.',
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
    };
  });

  return <WorldMapClient societies={mapSocieties} />;
}
