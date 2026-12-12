// Data for /map/atlas: turns societies and events into pins.
// Types and helpers that are safe in the browser. The builders that need country shapes live in atlas-build.ts (server only).
// Ported in part from the Cartographers Shared Ground atlas (src/lib/atlas.ts).

// ---- Societies ------------------------------------------------------------

export const categoryColor: Record<string, string> = {
  'Freedom Community': '#f59e0b',
  'Popup City': '#38bdf8',
  'Special Zone': '#f43f5e',
  Software: '#a78bfa',
  Startup: '#e2e8f0',
  DAO: '#2dd4bf',
  'Intentional Community': '#4ade80',
  'Regenerative Village Network': '#a3e635',
  Unclassified: '#64748b',
};
export const categories = Object.keys(categoryColor);
export const colorOf = (category: string) => categoryColor[category] ?? categoryColor.Unclassified;

/**
 * How a society is shown:
 * - visit: a permanent place you can go to (on the Visit map)
 * - popup: temporary, so it is known through its events (on the Events map)
 * - network: online, distributed or placeless (on the Network spectrum)
 */
export type Lens = 'visit' | 'popup' | 'network';

export interface AtlasSociety {
  id: number;
  lens: Lens;
  /** False when there is no known place: lat/lng are 0 and the society is not drawn on any map. */
  pinned: boolean;
  /** Radar scores, 0-100 (AI-scored, adjusted by quiz votes). */
  autonomy: number | null;
  scalability: number | null;
  slug: string;
  name: string;
  category: string;
  /** Online / Decentralized / Popup / Physical, as stored on nsnodes. */
  kind: string;
  location: string;
  lat: number;
  lng: number;
  /** Pin is a point in the country, not the actual site. */
  approximate: boolean;
  year?: number;
  country: string;
  /** Location text minus the country, e.g. "Chiang Mai". Empty for country-level pins. */
  place: string;
  url: string;
  mission: string;
  /** ISO alpha-3 codes of the host countries, for the country-context chips. */
  iso3: string[];
}

export interface UnpinnedSociety {
  slug: string;
  name: string;
  location: string;
}

/** A problem in the societies table that the map had to work around. */
export interface DataIssue {
  name: string;
  slug: string;
  issue: string;
}

// ---- Events ---------------------------------------------------------------

/** What getMapEvents() returns: one row per event or popup city, before coordinates are resolved. */
export interface MapEventRaw {
  key: string;
  title: string;
  /** ISO timestamps. Popup cities use midnight UTC of their start and end dates. */
  start: string;
  end: string;
  lat: number | null;
  lng: number | null;
  location: string;
  country: string;
  networkState: string;
  url: string;
  tags: string[];
  kind: 'event' | 'popup';
}

export interface AtlasEvent {
  id: number;
  key: string;
  title: string;
  startMs: number;
  endMs: number;
  lat: number;
  lng: number;
  /** Pin sits on the society's pin, not the venue. */
  approximate: boolean;
  location: string;
  country: string;
  networkState: string;
  societySlug: string | null;
  url: string;
  tags: string[];
  kind: 'event' | 'popup';
}

export type EventWindow = '7d' | '30d' | '90d' | 'all';
export const WINDOW_DAYS: Record<EventWindow, number> = { '7d': 7, '30d': 30, '90d': 90, all: 3650 };
export const WINDOW_LABEL: Record<EventWindow, string> = { '7d': 'Next 7 days', '30d': 'Next 30 days', '90d': 'Next 90 days', all: 'All upcoming' };

/** Upcoming events that start inside the window, plus anything already running. */
export function inWindow(e: AtlasEvent, win: EventWindow, now: number) {
  return e.endMs >= now && e.startMs <= now + WINDOW_DAYS[win] * 86_400_000;
}

export function formatEventDates(startMs: number, endMs: number, kind: 'event' | 'popup') {
  const d = (ms: number, opts: Intl.DateTimeFormatOptions) => new Date(ms).toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });
  const day = { day: 'numeric', month: 'short' } as const;
  if (kind === 'popup' || endMs - startMs > 36 * 3_600_000) return `${d(startMs, day)} – ${d(endMs, { ...day, year: 'numeric' })}`;
  return d(startMs, { ...day, year: 'numeric' });
}

// ---- Timeline (societies) -------------------------------------------------

/** Years before this are grouped into one "earlier" bar. */
export const YEAR_FLOOR = 2017;

export interface Timeline {
  yearCeil: number;
  undated: number;
  buckets: { year: number; label: string; count: number }[];
}

export function buildTimeline(list: AtlasSociety[]): Timeline {
  const yearCeil = Math.max(new Date().getFullYear(), ...list.map((p) => p.year ?? 0));
  const buckets = [
    { year: YEAR_FLOOR - 1, label: `<${YEAR_FLOOR}`, count: list.filter((p) => p.year && p.year < YEAR_FLOOR).length },
  ];
  for (let y = YEAR_FLOOR; y <= yearCeil; y++) {
    buckets.push({ year: y, label: `'${String(y).slice(2)}`, count: list.filter((p) => p.year === y).length });
  }
  return { yearCeil, undated: list.filter((p) => !p.year).length, buckets };
}

// ---- Geometry -------------------------------------------------------------

export function formatCoord(lat: number, lng: number, digits = 4) {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(digits)}°${ns}  ${Math.abs(lng).toFixed(digits)}°${ew}`;
}

/**
 * A thin curved line between two points on a flat (Mercator) map: a quadratic
 * bezier bowed to one side. Longitudes are unwrapped so a Tokyo → San Francisco
 * line crosses the Pacific instead of the whole map.
 */
export function arc(from: [number, number], to: [number, number], steps = 48): [number, number][] {
  const [x1, y1] = from;
  const y2 = to[1];
  let x2 = to[0];
  if (x2 - x1 > 180) x2 -= 360;
  else if (x1 - x2 > 180) x2 += 360;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const bow = 0.22;
  const cx = mx - dy * bow;
  const cy = Math.max(-80, Math.min(80, my + dx * bow));
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2]);
  }
  return pts;
}
