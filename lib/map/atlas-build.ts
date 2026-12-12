// Server-only: builds map pins from societies and events.
// Kept apart from atlas-data.ts so the country shapes never reach the browser bundle.
import { feature } from 'topojson-client';
import { geoCentroid, geoContains, geoDistance } from 'd3-geo';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countriesTopo from 'world-atlas/countries-110m.json';
import shapes from '@/lib/data/map/world-shapes.json';
import { parseSocietyLocation } from '@/lib/data/map/society-locations';
import { SOCIETY_COORDINATES, type SocietyCoordinate } from '@/lib/data/map/society-coordinates';
import { societyNameToSlug } from '@/lib/utils/slug';
import type { SocietyDatabase } from '@/lib/data/societies-database';
import { categoryColor, type AtlasEvent, type AtlasSociety, type MapEventRaw, type UnpinnedSociety } from './atlas-data';

// The country a pin sits in comes from its coordinates, not from the free-text location
// (the database says Network School is in Kazakhstan; the pin says Malaysia).
const iso3ByNumeric = new Map(
  Object.entries((shapes as { countries: Record<string, { numeric: string }> }).countries).map(([iso3, c]) => [String(Number(c.numeric)), iso3])
);
const countryShapes = (() => {
  const topo = countriesTopo as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  return feature(topo, topo.objects.countries).features;
})();
/** True if the pin is inside, or within ~1,500 km of the centre of, any of the named countries (islands the 110m map lacks). */
function pinNearCountries(lng: number, lat: number, iso3s: string[]): boolean {
  return iso3s.some((iso) => {
    const f = countryShapes.find((x) => x.id != null && iso3ByNumeric.get(String(Number(x.id))) === iso);
    return !!f && geoDistance([lng, lat], geoCentroid(f)) * 6371 < 1500;
  });
}
/** ISO alpha-3 of the country containing the point, if the 110m map has it (small islands and microstates are missing). */
function iso3At(lng: number, lat: number): string | undefined {
  const hit = countryShapes.find((f) => geoContains(f, [lng, lat]));
  return hit?.id != null ? iso3ByNumeric.get(String(Number(hit.id))) : undefined;
}

const countryNames = (shapes as { countries: Record<string, { name: string }> }).countries;

function placeOf(location: string, country: string): string {
  const parts = location.split(',').map((s) => s.trim());
  if (parts.length < 2) return '';
  const tail = parts[parts.length - 1];
  const isCountry = tail.toLowerCase() === country.toLowerCase() || Object.values(countryNames).some((c) => c.name.toLowerCase() === tail.toLowerCase());
  return isCountry ? parts.slice(0, -1).join(', ') : '';
}

export function buildAtlasSocieties(societies: SocietyDatabase[]): {
  pinned: AtlasSociety[];
  unpinned: UnpinnedSociety[];
} {
  const pinned: AtlasSociety[] = [];
  const unpinned: UnpinnedSociety[] = [];
  // Two societies can share a slug ("Our World" in Tanzania and in the UK). Pin one only if its own location agrees with the coordinates.
  const slugCount = new Map<string, number>();
  for (const s of societies) slugCount.set(societyNameToSlug(s.name), (slugCount.get(societyNameToSlug(s.name)) ?? 0) + 1);
  for (const s of societies) {
    const slug = societyNameToSlug(s.name);
    let c: SocietyCoordinate | undefined = SOCIETY_COORDINATES[slug];
    if (c && (slugCount.get(slug) ?? 0) > 1) {
      const named = parseSocietyLocation(s.location).countries;
      const atPin = iso3At(c.lng, c.lat);
      const agrees = atPin ? named.includes(atPin) : pinNearCountries(c.lng, c.lat, named);
      if (!agrees) c = undefined;
    }
    if (!c) {
      unpinned.push({ slug, name: s.name, location: s.location ?? '' });
      continue;
    }
    // Country from the pin; fall back to the location text for places the 110m map lacks.
    const atPin = iso3At(c.lng, c.lat);
    const countries = atPin ? [atPin] : parseSocietyLocation(s.location).countries;
    const country = countries[0] ? (countryNames[countries[0]]?.name ?? '') : '';
    const year = s.founded ? Number(s.founded.match(/\d{4}/)?.[0]) || undefined : undefined;
    pinned.push({
      id: pinned.length,
      slug,
      name: s.name,
      category: s.category && categoryColor[s.category] ? s.category : 'Unclassified',
      kind: s.type || 'Unclassified',
      location: s.location ?? '',
      lat: c.lat,
      lng: c.lng,
      approximate: !!c.approximate,
      year,
      country,
      place: c.approximate ? '' : placeOf(s.location ?? '', country),
      url: s.url,
      mission: s.mission,
      iso3: countries,
    });
  }
  pinned.sort((a, b) => a.name.localeCompare(b.name));
  pinned.forEach((p, i) => (p.id = i));
  unpinned.sort((a, b) => a.name.localeCompare(b.name));
  return { pinned, unpinned };
}

/** Placeholders the events pipeline uses when there is no physical place. */
const NO_PLACE = new Set(['virtual', 'online', 'tbd', '']);

/**
 * Resolution order: the event's own lat/lng, then the pin of the society that runs it.
 * Events whose location is "Virtual" never get a pin. Returns the pinned events and how many were left off.
 */
export function buildAtlasEvents(
  raw: MapEventRaw[],
  societies: AtlasSociety[]
): { events: AtlasEvent[]; virtual: number; noLocation: number } {
  const bySlug = new Map(societies.map((s) => [s.slug, s]));
  const events: AtlasEvent[] = [];
  let virtual = 0;
  let noLocation = 0;
  for (const e of raw) {
    const societySlug = e.networkState ? societyNameToSlug(e.networkState) : null;
    const society = societySlug ? bySlug.get(societySlug) : undefined;
    const loc = e.location.trim().toLowerCase();
    let lat = e.lat;
    let lng = e.lng;
    let approximate = false;
    if (lat == null || lng == null) {
      if (loc === 'virtual' || loc === 'online') {
        virtual++;
        continue;
      }
      if (!society) {
        noLocation++;
        continue;
      }
      lat = society.lat;
      lng = society.lng;
      approximate = true;
    }
    events.push({
      id: events.length,
      key: e.key,
      title: e.title,
      startMs: Date.parse(e.start),
      endMs: Date.parse(e.end),
      lat,
      lng,
      approximate,
      location: NO_PLACE.has(loc) ? (society?.place || society?.country || '') : e.location,
      country: e.country,
      networkState: e.networkState,
      societySlug: society ? society.slug : null,
      url: e.url,
      tags: e.tags,
      kind: e.kind,
    });
  }
  events.sort((a, b) => a.startMs - b.startMs);
  events.forEach((e, i) => (e.id = i));
  return { events, virtual, noLocation };
}

