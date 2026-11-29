import shapes from './world-shapes.json';

/**
 * Turns the free-text `location` of a society ("USA,Global", "Koh Phangan, Thailand",
 * "Washington, DC") into ISO alpha-3 country codes.
 *
 * Tokens are split on commas. Country names come from the ISO table in world-shapes.json,
 * plus the aliases below. City names are ignored because each one is paired with its country.
 */
const ALIASES: Record<string, string> = {
  usa: 'USA',
  us: 'USA',
  'united states': 'USA',
  dc: 'USA', // "Washington, DC"
  uk: 'GBR',
  'united kingdom': 'GBR',
  turkey: 'TUR',
  vietnam: 'VNM',
  venezuela: 'VEN',
  tanzania: 'TZA',
  russia: 'RUS',
  'south korea': 'KOR',
  bolivia: 'BOL',
  iran: 'IRN',
  laos: 'LAO',
  taiwan: 'TWN',
  // Autonomous region of Papua New Guinea
  bougainville: 'PNG',
};

/** Tokens that describe reach rather than a place on the map. */
export const REGION_TOKENS = new Set(['global', 'africa', 'europe', 'asia', 'latam', 'latin america', 'online']);

const BY_NAME = new Map<string, string>(
  Object.entries(shapes.countries).map(([iso3, c]) => [c.name.toLowerCase(), iso3])
);

export interface ParsedLocation {
  countries: string[];
  regions: string[]; // e.g. "Global", "Africa"
}

export function parseSocietyLocation(location: string | undefined | null): ParsedLocation {
  const countries: string[] = [];
  const regions: string[] = [];
  for (const raw of (location ?? '').split(',')) {
    const token = raw.trim();
    if (!token) continue;
    const key = token.toLowerCase();
    if (REGION_TOKENS.has(key)) {
      regions.push(token);
      continue;
    }
    const iso3 = ALIASES[key] ?? BY_NAME.get(key);
    if (iso3 && !countries.includes(iso3)) countries.push(iso3);
  }
  return { countries, regions };
}
