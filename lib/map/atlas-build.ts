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
import { categoryColor, type AtlasEvent, type AtlasSociety, type DataIssue, type Lens, type MapEventRaw, type UnpinnedSociety } from './atlas-data';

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

/** Scores are stored 0-1. A 50/50 pair is the default for an unscored society, so it is not plotted. */
function radarScores(a: number | null | undefined, sc: number | null | undefined): { autonomy: number | null; scalability: number | null } {
  if (a == null || sc == null) return { autonomy: null, scalability: null };
  const to100 = (v: number) => Math.round(v <= 1 ? v * 100 : v);
  const [x, y] = [to100(a), to100(sc)];
  return x === 50 && y === 50 ? { autonomy: null, scalability: null } : { autonomy: x, scalability: y };
}

const clean = (v: string | null | undefined) => (v ?? '').replace(/\s+/g, ' ').trim();

/**
 * Every society, cleaned, with the lens that decides which view it belongs to.
 * The table has stray spaces and line breaks ("Special Zone ", "Destiny\n") and some
 * contradictory type/category pairs; the cleaned values are used and each problem is
 * returned in `issues` so it can be fixed at the source.
 */
export function buildAtlasSocieties(societies: SocietyDatabase[]): {
  societies: AtlasSociety[];
  unpinned: UnpinnedSociety[];
  issues: DataIssue[];
} {
  const out: AtlasSociety[] = [];
  const unpinned: UnpinnedSociety[] = [];
  const issues: DataIssue[] = [];
  // Two societies can share a slug ("Our World" in Tanzania and in the UK). Pin one only if its own location agrees with the coordinates.
  const slugCount = new Map<string, number>();
  for (const s of societies) slugCount.set(societyNameToSlug(s.name), (slugCount.get(societyNameToSlug(s.name)) ?? 0) + 1);

  for (const s of societies) {
    const name = clean(s.name);
    const slug = societyNameToSlug(s.name);
    const location = clean(s.location);
    const rawCategory = clean(s.category);
    const category = categoryColor[rawCategory] ? rawCategory : 'Unclassified';
    const type = clean(s.type) || 'Unclassified';
    const flag = (issue: string) => issues.push({ name, slug, issue });

    if (name !== s.name) flag('Name has stray spaces or a line break');
    if (s.category && rawCategory !== s.category) flag('Category has stray spaces');
    if ((slugCount.get(slug) ?? 0) > 1) flag('Another society has the same name');
    if (!categoryColor[rawCategory]) flag(rawCategory ? `Unknown category "${rawCategory}"` : 'No category');

    let c: SocietyCoordinate | undefined = SOCIETY_COORDINATES[slug];
    if (c && (slugCount.get(slug) ?? 0) > 1) {
      const named = parseSocietyLocation(s.location).countries;
      const atPin = iso3At(c.lng, c.lat);
      const agrees = atPin ? named.includes(atPin) : pinNearCountries(c.lng, c.lat, named);
      if (!agrees) c = undefined;
    }
    const pinned = !!c;
    if (!pinned) unpinned.push({ slug, name, location });
    if (!pinned && type === 'Physical') flag('Physical, but no place set (location is "' + (location || 'empty') + '")');
    if (category === 'Popup City' && type !== 'Popup') flag(`Category is Popup City but type is ${type}`);

    // Country from the pin; fall back to the location text for places the 110m map lacks.
    const atPin = c ? iso3At(c.lng, c.lat) : undefined;
    const countries = c ? (atPin ? [atPin] : parseSocietyLocation(s.location).countries) : [];
    const country = countries[0] ? (countryNames[countries[0]]?.name ?? '') : '';
    const year = s.founded ? Number(s.founded.match(/\d{4}/)?.[0]) || undefined : undefined;

    // Temporary things are known through their events; online and placeless ones have no map.
    const lens: Lens = !pinned || type === 'Online' || type === 'Decentralized' ? 'network' : type === 'Popup' || category === 'Popup City' ? 'popup' : 'visit';

    const score = radarScores(s.autonomy, s.scalability);
    if (!score.autonomy) flag('Radar score is the 50/50 default (not scored yet)');

    out.push({
      id: 0,
      lens,
      pinned,
      autonomy: score.autonomy,
      scalability: score.scalability,
      slug,
      name,
      category,
      kind: type,
      location,
      lat: c?.lat ?? 0,
      lng: c?.lng ?? 0,
      approximate: !!c?.approximate,
      year,
      country,
      place: c && !c.approximate ? placeOf(location, country) : '',
      url: s.url,
      mission: s.mission,
      iso3: countries,
    });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  out.forEach((p, i) => (p.id = i));
  unpinned.sort((a, b) => a.name.localeCompare(b.name));
  return { societies: out, unpinned, issues };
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
      if (!society || !society.pinned) {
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

