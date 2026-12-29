'use client';

import SpectrumChart from './SpectrumChart';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Maximize2 } from 'lucide-react';
import {
  WINDOW_LABEL,
  arc,
  buildTimeline,
  categories,
  colorOf,
  formatCoord,
  formatEventDates,
  inWindow,
  type AtlasEvent,
  type AtlasSociety,
  type EventWindow,
  type UnpinnedSociety,
  YEAR_FLOOR,
} from '@/lib/map/atlas-data';
import AtlasPanel, { type ContextChip, type Selection } from './AtlasPanel';
import AtlasSearch, { type Area } from './AtlasSearch';
import YearScrubber from './YearScrubber';

// /map/explore: a point map of network societies and their events.
// Societies are filled dots (clusters are donuts by category). Events are rings
// (clusters are counted rings); orange rings are multi-week pop-up cities.

export type Mode = 'societies' | 'events' | 'network';
const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'societies', label: 'Places to visit', hint: 'Permanent places you can go to' },
  { id: 'events', label: 'Events', hint: 'Pop-ups and meetups, happening soon' },
  { id: 'network', label: 'Network', hint: 'Online and spread-out projects' },
];
const WINDOWS: EventWindow[] = ['7d', '30d', '90d', 'all'];

const STYLE = 'https://tiles.openfreemap.org/styles/dark';
const catKey = (c: string) => `c${categories.indexOf(c)}`;
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EMPTY: GeoJSON.FeatureCollection<GeoJSON.Point> = { type: 'FeatureCollection', features: [] };

type Pt = { lat: number; lng: number };

function societyFeatures(list: AtlasSociety[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: list.map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { id: p.id, name: p.name, category: p.category, color: colorOf(p.category), approximate: p.approximate },
    })),
  };
}

function eventFeatures(list: AtlasEvent[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: list.map((e) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [e.lng, e.lat] },
      properties: { id: e.id, title: e.title, popup: e.kind === 'popup', approximate: e.approximate },
    })),
  };
}

/** Thin arcs from a society's pin to each of its events held somewhere else. */
function lineFeatures(
  events: AtlasEvent[],
  bySlug: Map<string, AtlasSociety>,
  focusSlug: string | null
): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  const features: GeoJSON.Feature<GeoJSON.LineString>[] = [];
  for (const e of events) {
    const s = e.societySlug ? bySlug.get(e.societySlug) : undefined;
    if (!s || e.approximate) continue;
    if (Math.abs(s.lat - e.lat) < 0.05 && Math.abs(s.lng - e.lng) < 0.05) continue;
    features.push({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: arc([s.lng, s.lat], [e.lng, e.lat]) },
      properties: { on: s.slug === focusSlug },
    });
  }
  return { type: 'FeatureCollection', features };
}

/** SVG donut for a society cluster: one arc per category, count in the middle. */
function donut(props: Record<string, number>): HTMLDivElement {
  const total = props.point_count;
  const parts = categories.map((c) => ({ c, n: props[catKey(c)] ?? 0 })).filter((x) => x.n > 0);
  const size = Math.round(30 + Math.min(1, Math.log2(total) / 5) * 26);
  const r = size / 2;
  const r0 = r - 4.5;
  let a = -Math.PI / 2;
  const arcs = parts
    .map(({ c, n }) => {
      const a1 = a + (n / total) * Math.PI * 2;
      const large = a1 - a > Math.PI ? 1 : 0;
      const p = (ang: number, rr: number) => `${r + rr * Math.cos(ang)} ${r + rr * Math.sin(ang)}`;
      const d =
        parts.length === 1
          ? `M ${p(-Math.PI / 2, r)} A ${r} ${r} 0 1 1 ${p(-Math.PI / 2 - 0.0001, r)} L ${p(-Math.PI / 2 - 0.0001, r0)} A ${r0} ${r0} 0 1 0 ${p(-Math.PI / 2, r0)} Z`
          : `M ${p(a, r)} A ${r} ${r} 0 ${large} 1 ${p(a1, r)} L ${p(a1, r0)} A ${r0} ${r0} 0 ${large} 0 ${p(a, r0)} Z`;
      a = a1;
      return `<path d="${d}" fill="${colorOf(c)}"/>`;
    })
    .join('');
  const label = `${total} societies: ${parts
    .sort((x, y) => y.n - x.n)
    .map((x) => `${x.n} ${x.c}`)
    .join(', ')}`;
  const el = document.createElement('div');
  el.className = 'atlas-donut';
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.setAttribute('aria-label', `${label}. Zoom in`);
  el.title = label;
  el.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${r}" cy="${r}" r="${r0}" fill="#020617" fill-opacity="0.88"/>
    ${arcs}
    <text x="${r}" y="${r}" dy="0.35em" text-anchor="middle">${total}</text>
  </svg>`;
  return el;
}

/** Pulsing target drawn on the selected pin. */
function reticle(color: string) {
  const el = document.createElement('div');
  el.className = 'atlas-reticle';
  el.style.setProperty('--c', color);
  el.innerHTML = `<span class="ring"></span><span class="ring r2"></span><span class="tick t"></span><span class="tick r"></span><span class="tick b"></span><span class="tick l"></span>`;
  return el;
}

function inBounds(b: maplibregl.LngLatBounds, p: Pt) {
  return [p.lng, p.lng + 360, p.lng - 360].some((lng) => b.contains([lng, p.lat]));
}

export interface AtlasMapProps {
  societies: AtlasSociety[];
  unpinned: UnpinnedSociety[];
  events: AtlasEvent[];
  hiddenEvents: { virtual: number; noLocation: number };
  /** Server time, so the "upcoming" cut-off is the same on server and client. */
  now: number;
  countryContext: Record<string, ContextChip[]>;
  initial: { mode: Mode; win: EventWindow; society: string | null };
}

export default function AtlasMap({ societies, unpinned, events, hiddenEvents, now, countryContext, initial }: AtlasMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const clearClustersRef = useRef<() => void>(() => {});
  const [ready, setReady] = useState(false);

  // Only permanent places go on the map; online and spread-out projects live in the Network view.
  const visitable = useMemo(() => societies.filter((s) => s.lens === 'visit'), [societies]);
  const networked = useMemo(() => societies.filter((s) => s.lens === 'network'), [societies]);
  const pinnedSocieties = useMemo(() => societies.filter((s) => s.pinned), [societies]);
  const timeline = useMemo(() => buildTimeline(visitable), [visitable]);
  const societyBySlug = useMemo(() => new Map(societies.map((s) => [s.slug, s])), [societies]);

  const [mode, setMode] = useState<Mode>(events.length === 0 && initial.mode === 'events' ? 'societies' : initial.mode);
  const [win, setWin] = useState<EventWindow>(initial.win);
  const [hiddenCats, setHiddenCats] = useState<Set<string>>(new Set());
  const [yearMax, setYearMax] = useState(timeline.yearCeil);
  const [showUndated, setShowUndated] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [sel, setSel] = useState<{ t: 's' | 'e'; id: number } | null>(() => {
    const s = initial.society ? societyBySlug.get(initial.society) : undefined;
    return s ? { t: 's', id: s.id } : null;
  });
  const [hover, setHover] = useState<string | null>(null);
  const [tip, setTip] = useState<{ key: string; x: number; y: number } | null>(null);
  const [inView, setInView] = useState<{ s: number[]; e: number[] }>({ s: [], e: [] });
  const [cursor, setCursor] = useState<Pt | null>(null);
  const [zoom, setZoom] = useState(1.6);

  const shownSocieties = useMemo(
    () =>
      mode !== 'societies'
        ? []
        : visitable.filter((p) => !hiddenCats.has(p.category) && (p.year ? p.year <= yearMax : showUndated)),
    [mode, visitable, hiddenCats, yearMax, showUndated]
  );
  const shownEvents = useMemo(() => (mode !== 'events' ? [] : events.filter((e) => inWindow(e, win, now))), [mode, events, win, now]);
  const shownSocietiesRef = useRef(shownSocieties);
  const shownEventsRef = useRef(shownEvents);

  const selection: Selection = useMemo(() => {
    if (!sel) return null;
    if (sel.t === 's') return societies[sel.id] ? { t: 's', society: societies[sel.id] } : null;
    return events[sel.id] ? { t: 'e', event: events[sel.id] } : null;
  }, [sel, societies, events]);
  const selectedPt: (Pt & { color: string }) | null = selection
    ? selection.t === 's'
      ? { lat: selection.society.lat, lng: selection.society.lng, color: colorOf(selection.society.category) }
      : { lat: selection.event.lat, lng: selection.event.lng, color: selection.event.kind === 'popup' ? '#fb923c' : '#fbbf24' }
    : null;
  const focusSlug = selection ? (selection.t === 's' ? selection.society.slug : selection.event.societySlug) : null;

  const upcomingByS = useMemo(() => {
    const m = new Map<string, AtlasEvent[]>();
    for (const e of events) if (e.societySlug && e.endMs >= now) m.set(e.societySlug, [...(m.get(e.societySlug) ?? []), e]);
    return m;
  }, [events, now]);

  const refreshInView = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const b = map.getBounds();
    setInView({
      s: shownSocietiesRef.current.filter((p) => inBounds(b, p)).map((p) => p.id),
      e: shownEventsRef.current.filter((p) => inBounds(b, p)).map((p) => p.id),
    });
  }, []);

  // ---- Map setup (once) -------------------------------------------------------
  useEffect(() => {
    if (!container.current) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: STYLE,
      center: [15, 22],
      zoom: 1.6,
      minZoom: 1,
      attributionControl: { compact: true },
      renderWorldCopies: true,
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 90, unit: 'metric' }), 'bottom-left');
    const resizer = new ResizeObserver(() => map.resize());
    resizer.observe(container.current);

    // Society cluster donuts are HTML markers kept in sync with the clustered source.
    const cache = new Map<number, maplibregl.Marker>();
    let onScreen = new Map<number, maplibregl.Marker>();
    const clearClusters = () => {
      onScreen.forEach((m) => m.remove());
      onScreen = new Map();
      cache.clear();
    };
    const syncClusters = () => {
      if (!map.getSource('societies') || !map.isSourceLoaded('societies')) return;
      const next = new Map<number, maplibregl.Marker>();
      for (const f of map.querySourceFeatures('societies')) {
        const props = f.properties as Record<string, number>;
        if (!props.cluster) continue;
        const id = props.cluster_id;
        if (next.has(id)) continue;
        let m = cache.get(id);
        if (!m) {
          const el = donut(props);
          const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number];
          const expand = async () => {
            const z = await (map.getSource('societies') as GeoJSONSource).getClusterExpansionZoom(id);
            map.easeTo({ center: coords, zoom: z + 0.3, duration: reduceMotion() ? 0 : 700 });
          };
          el.addEventListener('click', expand);
          el.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), expand()));
          m = new maplibregl.Marker({ element: el }).setLngLat(coords);
          cache.set(id, m);
        }
        next.set(id, m);
        if (!onScreen.has(id)) m.addTo(map);
      }
      onScreen.forEach((m, id) => !next.has(id) && m.remove());
      onScreen = next;
    };
    clearClustersRef.current = clearClusters;

    map.on('load', () => {
      map.addSource('societies', {
        type: 'geojson',
        data: societyFeatures(shownSocietiesRef.current),
        cluster: true,
        clusterRadius: 44,
        clusterMaxZoom: 8,
        clusterProperties: Object.fromEntries(
          categories.map((c) => [catKey(c), ['+', ['case', ['==', ['get', 'category'], c], 1, 0]]])
        ),
      });
      map.addSource('events', {
        type: 'geojson',
        data: eventFeatures(shownEventsRef.current),
        cluster: true,
        clusterRadius: 38,
        clusterMaxZoom: 8,
      });
      map.addSource('lines', { type: 'geojson', data: lineFeatures([], new Map(), null), lineMetrics: true });
      map.addSource('focus', { type: 'geojson', data: EMPTY });

      map.addLayer({
        id: 'lines',
        type: 'line',
        source: 'lines',
        layout: { 'line-cap': 'round' },
        paint: {
          'line-width': ['case', ['get', 'on'], 2, 1.1],
          'line-opacity': ['case', ['get', 'on'], 1, 0.5],
          'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, 'rgba(245,158,11,0.95)', 1, 'rgba(245,158,11,0.08)'],
        },
      });

      // Events: rings. Drawn under the society dots so a ring around a dot reads as "something is on here".
      const single: maplibregl.FilterSpecification = ['!', ['has', 'point_count']];
      map.addLayer({
        id: 'ev-points',
        type: 'circle',
        source: 'events',
        filter: single,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 8, 10, 14],
          'circle-color': 'rgba(251,191,36,0.10)',
          'circle-stroke-color': ['case', ['get', 'popup'], '#fb923c', '#fbbf24'],
          'circle-stroke-width': ['case', ['get', 'popup'], 3, 2],
          'circle-stroke-opacity': ['case', ['get', 'approximate'], 0.7, 1],
        },
      });
      map.addLayer({
        id: 'ev-clusters',
        type: 'circle',
        source: 'events',
        filter: ['has', 'point_count'],
        paint: {
          'circle-radius': ['step', ['get', 'point_count'], 15, 10, 19, 50, 24],
          'circle-color': 'rgba(28,25,23,0.9)',
          'circle-stroke-color': '#fbbf24',
          'circle-stroke-width': 2,
        },
      });
      map.addLayer({
        id: 'ev-count',
        type: 'symbol',
        source: 'events',
        filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 12 },
        paint: { 'text-color': '#fde68a' },
      });

      // Societies: dots.
      const unclustered: maplibregl.FilterSpecification = ['!', ['has', 'point_count']];
      map.addLayer({
        id: 'glow',
        type: 'circle',
        source: 'societies',
        filter: unclustered,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 9, 10, 16],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.16,
          'circle-blur': 0.9,
        },
      });
      map.addLayer({
        id: 'points',
        type: 'circle',
        source: 'societies',
        filter: unclustered,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 4.5, 10, 7],
          'circle-color': ['get', 'color'],
          'circle-opacity': ['case', ['get', 'approximate'], 0.45, 1],
          'circle-stroke-color': ['case', ['get', 'approximate'], ['get', 'color'], '#020617'],
          'circle-stroke-width': ['case', ['get', 'approximate'], 1.5, 1.5],
        },
      });
      map.addLayer({
        id: 'focus',
        type: 'circle',
        source: 'focus',
        paint: { 'circle-radius': 13, 'circle-color': 'transparent', 'circle-stroke-color': '#f8fafc', 'circle-stroke-width': 1.5, 'circle-stroke-opacity': 0.9 },
      });
      map.addLayer({
        id: 'labels',
        type: 'symbol',
        source: 'societies',
        filter: unclustered,
        minzoom: 4,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11.5,
          'text-offset': [0, 1.15],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: { 'text-color': '#e2e8f0', 'text-halo-color': '#020617', 'text-halo-width': 1.6 },
      });

      const hoverOn = (prefix: 's' | 'e') => (e: maplibregl.MapLayerMouseEvent) => {
        const f = e.features?.[0];
        if (!f) return;
        map.getCanvas().style.cursor = 'pointer';
        const key = `${prefix}:${Number(f.properties.id)}`;
        setHover(key);
        setTip({ key, x: e.point.x, y: e.point.y });
      };
      const hoverOff = () => {
        map.getCanvas().style.cursor = '';
        setHover(null);
        setTip(null);
      };
      map.on('mousemove', 'points', hoverOn('s'));
      map.on('mousemove', 'ev-points', hoverOn('e'));
      map.on('mouseleave', 'points', hoverOff);
      map.on('mouseleave', 'ev-points', hoverOff);
      map.on('click', 'points', (e) => {
        const f = e.features?.[0];
        if (f) setSel({ t: 's', id: Number(f.properties.id) });
      });
      map.on('click', 'ev-points', (e) => {
        const f = e.features?.[0];
        if (f) setSel({ t: 'e', id: Number(f.properties.id) });
      });
      map.on('click', 'ev-clusters', async (e) => {
        const f = e.features?.[0];
        if (!f) return;
        const z = await (map.getSource('events') as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id);
        map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: z + 0.3, duration: reduceMotion() ? 0 : 700 });
      });
      map.on('mouseenter', 'ev-clusters', () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', 'ev-clusters', () => (map.getCanvas().style.cursor = ''));

      map.on('render', syncClusters);
      // Open framed on whatever is showing, clear of the search bar and the bottom control.
      const pts: Pt[] = [...shownSocietiesRef.current, ...shownEventsRef.current];
      if (pts.length) {
        const b = new maplibregl.LngLatBounds();
        pts.forEach((p) => b.extend([p.lng, p.lat]));
        map.fitBounds(b, { padding: { top: 120, bottom: 170, left: 30, right: 30 }, maxZoom: 6, duration: 0 });
      }
      refreshInView();
      setReady(true);
    });

    let raf = 0;
    map.on('mousemove', (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setCursor({ lng: e.lngLat.wrap().lng, lat: e.lngLat.lat }));
    });
    map.on('mouseout', () => setCursor(null));
    map.on('zoom', () => setZoom(map.getZoom()));
    map.on('moveend', refreshInView);
    map.on('movestart', () => setTip(null));

    return () => {
      cancelAnimationFrame(raf);
      resizer.disconnect();
      clearClusters();
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // The map is created once; data changes flow through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Data → map ---------------------------------------------------------------
  useEffect(() => {
    shownSocietiesRef.current = shownSocieties;
    const map = mapRef.current;
    if (!ready || !map) return;
    clearClustersRef.current();
    (map.getSource('societies') as GeoJSONSource | undefined)?.setData(societyFeatures(shownSocieties));
    refreshInView();
  }, [shownSocieties, ready, refreshInView]);

  useEffect(() => {
    shownEventsRef.current = shownEvents;
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource('events') as GeoJSONSource | undefined)?.setData(eventFeatures(shownEvents));
    refreshInView();
  }, [shownEvents, ready, refreshInView]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const lines = lineFeatures([], societyBySlug, null);
    (map.getSource('lines') as GeoJSONSource | undefined)?.setData(lines);
  }, [mode, shownEvents, societyBySlug, focusSlug, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    let pt: Pt | undefined;
    if (hover && hover !== `${sel?.t}:${sel?.id}`) {
      const id = Number(hover.slice(2));
      pt = hover.startsWith('s:') ? societies[id] : events[id];
    }
    (map.getSource('focus') as GeoJSONSource | undefined)?.setData(
      pt ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [pt.lng, pt.lat] }, properties: {} }] } : EMPTY
    );
  }, [hover, sel, societies, events, ready]);

  // Selected pin: reticle + fly there.
  const selKey = sel ? `${sel.t}:${sel.id}` : '';
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !selectedPt) return;
    const marker = new maplibregl.Marker({ element: reticle(selectedPt.color) }).setLngLat([selectedPt.lng, selectedPt.lat]).addTo(map);
    map.flyTo({
      center: [selectedPt.lng, selectedPt.lat],
      zoom: Math.max(map.getZoom(), selection?.t === 's' && selection.society.approximate ? 4.5 : 6.5),
      duration: reduceMotion() ? 0 : 1400,
      essential: true,
      padding: { top: 60, bottom: 140, left: 0, right: 0 },
    });
    return () => {
      marker.remove();
    };
    // Re-run only when the selected pin changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selKey, ready]);

  // ---- URL state ---------------------------------------------------------------------
  useEffect(() => {
    const p = new URLSearchParams();
    p.set('mode', mode);
    if (mode === 'events') p.set('when', win);
    if (selection?.t === 's') p.set('society', selection.society.slug);
    window.history.replaceState(null, '', `${window.location.pathname}?${p.toString()}`);
  }, [mode, win, selection]);

  // ---- Timeline playback (societies mode) -------------------------------------------
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setYearMax((y) => {
        if (y >= timeline.yearCeil) {
          setPlaying(false);
          return y;
        }
        return y + 1;
      });
    }, 750);
    return () => clearInterval(t);
  }, [playing, timeline.yearCeil]);

  function togglePlay() {
    if (playing) return setPlaying(false);
    if (reduceMotion()) return setYearMax(timeline.yearCeil);
    if (yearMax >= timeline.yearCeil) setYearMax(YEAR_FLOOR - 1);
    setPlaying(true);
  }

  // ---- Camera helpers -----------------------------------------------------------------
  const fitArea = useCallback((pts: Area) => {
    const map = mapRef.current;
    if (!map || !pts.length) return;
    setSel(null);
    const duration = reduceMotion() ? 0 : 1100;
    if (pts.length === 1 || pts.every((p) => p.lat === pts[0].lat && p.lng === pts[0].lng)) {
      map.flyTo({ center: [pts[0].lng, pts[0].lat], zoom: pts[0].approximate ? 4.5 : 9, duration });
      return;
    }
    const b = new maplibregl.LngLatBounds();
    pts.forEach((p) => b.extend([p.lng, p.lat]));
    map.fitBounds(b, { padding: { top: 100, bottom: 160, left: 60, right: 60 }, maxZoom: 10, duration });
  }, []);

  const fitAll = useCallback(() => fitArea([...shownSocietiesRef.current, ...shownEventsRef.current]), [fitArea]);

  // ---- Keyboard -----------------------------------------------------------------------
  const order = useMemo(
    () => [
      ...inView.e.map((id) => ({ t: 'e' as const, id })),
      ...inView.s.map((id) => ({ t: 's' as const, id })),
    ],
    [inView]
  );
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (el.closest('input[type="text"], input[type="search"], textarea, select, [contenteditable="true"]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSel(null);
      } else if (e.key === '0') {
        fitAll();
      } else if ((e.key === ']' || e.key === '[') && order.length) {
        const i = sel ? order.findIndex((o) => o.t === sel.t && o.id === sel.id) : -1;
        const next = e.key === ']' ? (i + 1) % order.length : (i - 1 + order.length) % order.length;
        setSel(order[next]);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, sel, fitAll]);

  const catCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of visitable) m.set(p.category, (m.get(p.category) ?? 0) + 1);
    return m;
  }, [visitable]);
  const [netHover, setNetHover] = useState<number | null>(null);
  const upcomingTotal = useMemo(() => events.filter((e) => inWindow(e, win, now)).length, [events, win, now]);

  const tipSociety = tip?.key.startsWith('s:') ? societies[Number(tip.key.slice(2))] : null;
  const tipEvent = tip?.key.startsWith('e:') ? events[Number(tip.key.slice(2))] : null;
  const tipIsSelected = tip && sel && tip.key === `${sel.t}:${sel.id}`;

  return (
    <div className="atlas-map absolute inset-0 flex flex-col md:flex-row">
      <div className="relative min-h-0 flex-1">
        <div className={`absolute inset-0 ${mode === 'network' ? 'pointer-events-none opacity-0' : ''}`}>
          <div ref={container} className="h-full w-full" />
        </div>
        <div className={`atlas-grid pointer-events-none absolute inset-0 ${mode === 'network' ? 'hidden' : ''}`} aria-hidden />
        {mode === 'network' && (
          <div className="absolute inset-0 bg-slate-950 pt-[60px]">
            <div className="relative h-full">
              <SpectrumChart
                societies={networked}
                selectedId={sel?.t === 's' ? sel.id : null}
                hoverId={netHover}
                onSelect={(id) => setSel({ t: 's', id })}
                onHover={setNetHover}
              />
            </div>
          </div>
        )}

        {/* Top: mode toggle + search, then category chips */}
        <div className="pointer-events-none absolute left-3 right-14 top-3 z-10 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="What to show"
              className="atlas-seg pointer-events-auto flex overflow-hidden rounded-lg border border-slate-700/80 bg-slate-950/85 font-mono text-[11px] uppercase tracking-wider text-slate-300 shadow-2xl shadow-black/40 backdrop-blur-md"
            >
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={mode === m.id}
                  disabled={m.id === 'events' && events.length === 0}
                  title={m.hint}
                  onClick={() => setMode(m.id)}
                  className="px-3 py-2.5 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {m.label}
                </button>
              ))}
            </div>
            <AtlasSearch
              ref={searchRef}
              societies={pinnedSocieties}
              events={events.filter((e) => e.endMs >= now)}
              onPickArea={fitArea}
              onPickSociety={(id) => {
                setSel({ t: 's', id });
                const lens = societies[id]?.lens;
                if (lens === 'visit') setMode('societies');
              }}
              onPickEvent={(id) => setSel({ t: 'e', id })}
            />
          </div>
          {mode === 'societies' && (
            <div className="atlas-scroll atlas-scroll-hide pointer-events-auto -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {categories
                .filter((c) => catCounts.get(c))
                .map((c) => {
                  const off = hiddenCats.has(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={!off}
                      onClick={() =>
                        setHiddenCats((s) => {
                          const next = new Set(s);
                          if (next.has(c)) next.delete(c);
                          else next.add(c);
                          return next;
                        })
                      }
                      onDoubleClick={() => setHiddenCats(new Set(categories.filter((x) => x !== c)))}
                      title="Click to toggle · double-click to show only this"
                      className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] backdrop-blur-md transition-colors ${
                        off ? 'border-slate-800 bg-slate-950/60 text-slate-600' : 'border-slate-700 bg-slate-950/85 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full transition-opacity" style={{ backgroundColor: colorOf(c), opacity: off ? 0.25 : 1 }} />
                      {c}
                      <span className="font-mono text-[10px] text-slate-500">{catCounts.get(c)}</span>
                    </button>
                  );
                })}
              {hiddenCats.size > 0 && (
                <button
                  type="button"
                  onClick={() => setHiddenCats(new Set())}
                  className="shrink-0 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-amber-400 hover:text-amber-300"
                >
                  Show all
                </button>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          hidden={mode === 'network'}
          onClick={fitAll}
          aria-label="Fit everything on screen"
          title="Fit all (0)"
          className="absolute right-[10px] top-[86px] z-10 grid h-[29px] w-[29px] place-items-center rounded border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>

        {/* Hover tooltip */}
        {tip && !tipIsSelected && (tipSociety || tipEvent) && (
          <div
            className="pointer-events-none absolute z-20 max-w-[240px] -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-md border border-slate-700 bg-slate-950/95 px-2.5 py-1.5 shadow-xl backdrop-blur"
            style={{ left: tip.x, top: tip.y }}
          >
            {tipSociety ? (
              <>
                <p className="text-sm font-semibold text-white">{tipSociety.name}</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colorOf(tipSociety.category) }} />
                  {tipSociety.category}
                  {tipSociety.year ? ` · ${tipSociety.year}` : ''}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">{tipSociety.place || tipSociety.country}</p>
              </>
            ) : (
              tipEvent && (
                <>
                  <p className="text-sm font-semibold text-white">{tipEvent.title}</p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-amber-300">
                    {formatEventDates(tipEvent.startMs, tipEvent.endMs, tipEvent.kind)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{tipEvent.location || tipEvent.country}</p>
                </>
              )
            )}
          </div>
        )}

        {/* Bottom: year scrubber (societies) or event window (events, both) */}
        <div className={`pointer-events-none absolute bottom-9 left-3 right-3 z-10 flex justify-center md:bottom-10 ${mode === 'network' ? 'hidden' : ''}`}>
          <div className="w-full max-w-xl">
            {mode === 'societies' ? (
              <YearScrubber
                timeline={timeline}
                yearMax={yearMax}
                onYearMax={(y) => {
                  setPlaying(false);
                  setYearMax(y);
                }}
                playing={playing}
                onTogglePlay={togglePlay}
                showUndated={showUndated}
                onToggleUndated={() => setShowUndated((v) => !v)}
                shown={shownSocieties.length}
              />
            ) : (
              <div className="pointer-events-auto rounded-lg border border-slate-800 bg-slate-950/85 px-3 py-2.5 shadow-2xl shadow-black/40 backdrop-blur-md">
                <div className="flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
                  <span>
                    Events <span className="text-amber-400">{WINDOW_LABEL[win].toLowerCase()}</span>
                  </span>
                  <span className="tabular-nums text-slate-400">{upcomingTotal} on the map</span>
                </div>
                <div className="mt-2 flex gap-1.5" role="group" aria-label="Time window">
                  {WINDOWS.map((w) => (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={win === w}
                      onClick={() => setWin(w)}
                      className={`flex-1 rounded border px-2 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                        win === w ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {w === 'all' ? 'All' : w}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        <div
          className={`pointer-events-none absolute bottom-2 left-[110px] z-10 font-mono text-[10px] tabular-nums tracking-wider text-slate-500 ${
            mode === 'network' ? 'hidden' : 'hidden sm:block'
          }`}
        >
          {cursor ? formatCoord(cursor.lat, cursor.lng, 3) : '—'}
          <span className="ml-3 text-slate-600">Z {zoom.toFixed(1)}</span>
        </div>
      </div>

      <div className="h-[42%] shrink-0 border-t border-slate-800 md:h-auto md:w-[360px] md:border-l md:border-t-0 lg:w-[380px]">
        <AtlasPanel
          mode={mode}
          societiesInView={mode === 'network' ? networked : inView.s.map((id) => societies[id]).filter(Boolean)}
          eventsInView={inView.e.map((id) => events[id]).filter(Boolean)}
          societiesShown={shownSocieties.length}
          eventsShown={shownEvents.length}
          selection={selection}
          eventsBySociety={upcomingByS}
          societyBySlug={societyBySlug}
          countryContext={countryContext}
          unpinned={unpinned}
          hiddenEvents={hiddenEvents}
          onSelectSociety={(id) => setSel({ t: 's', id })}
          onSelectEvent={(id) => setSel({ t: 'e', id })}
          onHover={setHover}
          onFitArea={fitArea}
          onBack={() => setSel(null)}
        />
      </div>
    </div>
  );
}
