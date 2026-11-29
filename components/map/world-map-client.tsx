'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import shapes from '@/lib/data/map/world-shapes.json';
import {
  LAYERS,
  NO_DATA,
  RAMP,
  INDICATORS_GENERATED_AT,
  classOf,
  quintileBreaks,
  type MapLayer,
} from '@/lib/data/map/layers';
import { cn } from '@/lib/utils';

export interface MapSociety {
  name: string;
  slug: string;
  icon: string | null;
  location: string;
  countries: string[];
  regions: string[];
}

interface Shape {
  iso3: string | null;
  name: string;
  d: string;
  c: number[];
}
interface Dot {
  iso3: string;
  name: string;
  x: number;
  y: number;
}

const SHAPES = shapes.shapes as Shape[];
const DOTS = shapes.dots as Dot[];
const COUNTRIES = shapes.countries as Record<string, { name: string; numeric: string }>;

/** Short display names for the longest ISO names */
const SHORT_NAMES: Record<string, string> = {
  USA: 'United States',
  GBR: 'United Kingdom',
  BOL: 'Bolivia',
  VEN: 'Venezuela',
  TZA: 'Tanzania',
  IRN: 'Iran',
  RUS: 'Russia',
  KOR: 'South Korea',
  PRK: 'North Korea',
  TWN: 'Taiwan',
  VNM: 'Vietnam',
  LAO: 'Laos',
  SYR: 'Syria',
  MDA: 'Moldova',
  COD: 'DR Congo',
  FSM: 'Micronesia',
};
function countryName(iso3: string) {
  return SHORT_NAMES[iso3] ?? COUNTRIES[iso3]?.name ?? iso3;
}

/** Fixed bins for society counts: 1, 2, 3–5, 6–10, 11+ */
const SOCIETY_BREAKS = [2, 3, 6, 11];
const SOCIETY_LABELS = ['1', '2', '3 – 5', '6 – 10', '11+'];

const panel = 'border-2 border-border bg-card shadow-brutal-md';

export function WorldMapClient({ societies }: { societies: MapSociety[] }) {
  const [layerId, setLayerId] = useState('societies');
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<{ iso3: string; x: number; y: number } | null>(null);
  const [showMarkers, setShowMarkers] = useState(true);

  const layer = LAYERS.find((l) => l.id === layerId) ?? LAYERS[0];

  // Societies per country, built once
  const societiesByCountry = useMemo(() => {
    const map = new Map<string, MapSociety[]>();
    for (const s of societies) {
      for (const iso3 of s.countries) {
        const list = map.get(iso3) ?? [];
        list.push(s);
        map.set(iso3, list);
      }
    }
    return map;
  }, [societies]);

  const mapped = useMemo(() => societies.filter((s) => s.countries.length > 0), [societies]);
  const unmapped = useMemo(
    () => societies.filter((s) => s.countries.length === 0).sort((a, b) => a.name.localeCompare(b.name)),
    [societies]
  );

  // Marker positions: label point of each country shape, or its dot
  const anchors = useMemo(() => {
    const m = new Map<string, [number, number]>();
    for (const s of SHAPES) if (s.iso3) m.set(s.iso3, [s.c[0], s.c[1]]);
    for (const d of DOTS) m.set(d.iso3, [d.x, d.y]);
    return m;
  }, []);

  // Per-layer colouring, legend and ranking
  const view = useMemo(() => buildView(layer, societiesByCountry), [layer, societiesByCountry]);

  const selectedSocieties = selected ? societiesByCountry.get(selected) ?? [] : [];

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold font-mono">[ NETWORK SOCIETY MAP ]</h1>
        <p className="text-muted-foreground font-mono text-sm sm:text-base">
          {mapped.length} of {societies.length} projects name a country. Pick a layer below to compare host countries.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] lg:items-start gap-4">
        {/* Side panel */}
        <aside className={cn(panel, 'order-2 lg:order-1 flex flex-col divide-y-2 divide-border')}>
          <div className="p-4 space-y-1">
            <p className="font-mono text-xs text-muted-foreground uppercase">Layer</p>
            <h2 className="font-mono text-lg font-bold">{layer.label}</h2>
          </div>

          {selected ? (
            <CountryDetail
              iso3={selected}
              societies={selectedSocieties}
              onClose={() => setSelected(null)}
              onPickLayer={setLayerId}
              activeLayerId={layer.id}
              societiesByCountry={societiesByCountry}
            />
          ) : null}

          <div className="p-4 space-y-2">
            <p className="font-mono text-sm font-bold">Legend</p>
            <p className="font-mono text-xs text-muted-foreground">Click a country to see its details.</p>
            <ul className="space-y-1.5 pt-1">
              {view.legend.map((item) => (
                <li key={item.label} className="flex items-center gap-2 font-mono text-xs">
                  <span className="inline-block h-3.5 w-3.5 border border-border shrink-0" style={{ background: item.color }} />
                  {item.label}
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 space-y-2">
            <p className="font-mono text-sm font-bold">Description</p>
            <p className="font-mono text-xs leading-relaxed">{layer.description}</p>
            <p className="font-mono text-xs text-muted-foreground">
              Source:{' '}
              {layer.sourceUrl.startsWith('/') ? (
                <Link href={layer.sourceUrl} className="underline">
                  {layer.source}
                </Link>
              ) : (
                <a href={layer.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
                  {layer.source}
                </a>
              )}
              {view.year ? ` (${view.year})` : ''}
            </p>
          </div>

          {view.top.length > 0 ? (
            <div className="p-4 space-y-2">
              <p className="font-mono text-sm font-bold">
                {layer.kind === 'societies' ? 'Top host countries' : 'Host countries on this layer'}
              </p>
              <ol className="space-y-1">
                {view.top.map((row) => (
                  <li key={row.iso3}>
                    <button
                      type="button"
                      onClick={() => setSelected(row.iso3)}
                      className="w-full flex items-center justify-between gap-2 font-mono text-xs hover:bg-muted px-1 py-0.5 text-left"
                    >
                      <span className="truncate">{countryName(row.iso3)}</span>
                      <span className="tabular-nums text-muted-foreground">{row.label}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </aside>

        {/* Map */}
        <section className={cn(panel, 'order-1 lg:order-2 relative overflow-hidden')}>
          <div className="flex items-center justify-end gap-2 px-3 pt-3">
            <label className="flex items-center gap-2 font-mono text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showMarkers}
                onChange={(e) => setShowMarkers(e.target.checked)}
                className="accent-current"
              />
              Show society counts
            </label>
          </div>
          <svg
            viewBox={`0 0 ${shapes.width} ${shapes.height}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`World map: ${layer.label}`}
            onMouseLeave={() => setHovered(null)}
          >
            <g>
              {SHAPES.map((s, i) => {
                const fill = s.iso3 ? view.fill.get(s.iso3) ?? NO_DATA : NO_DATA;
                const isSelected = s.iso3 !== null && s.iso3 === selected;
                return (
                  <path
                    key={s.iso3 ?? `x${i}`}
                    d={s.d}
                    fill={fill}
                    stroke={isSelected ? 'var(--foreground)' : 'var(--background)'}
                    strokeWidth={isSelected ? 1.5 : 0.5}
                    className={cn(s.iso3 && 'cursor-pointer hover:opacity-80')}
                    onClick={() => s.iso3 && setSelected(s.iso3)}
                    onMouseMove={(e) => s.iso3 && setHovered({ iso3: s.iso3, ...svgPoint(e) })}
                  />
                );
              })}
            </g>
            {/* Micro-states as dots */}
            <g>
              {DOTS.map((d) => {
                const fill = view.fill.get(d.iso3);
                if (!fill && !societiesByCountry.has(d.iso3)) return null;
                return (
                  <circle
                    key={d.iso3}
                    cx={d.x}
                    cy={d.y}
                    r={3}
                    fill={fill ?? NO_DATA}
                    stroke={d.iso3 === selected ? 'var(--foreground)' : 'var(--background)'}
                    strokeWidth={0.75}
                    className="cursor-pointer"
                    onClick={() => setSelected(d.iso3)}
                    onMouseMove={(e) => setHovered({ iso3: d.iso3, ...svgPoint(e) })}
                  />
                );
              })}
            </g>
            {/* Society count markers */}
            {showMarkers ? (
              <g className="pointer-events-none">
                {[...societiesByCountry.entries()].map(([iso3, list]) => {
                  const p = anchors.get(iso3);
                  if (!p) return null;
                  const r = 5 + Math.sqrt(list.length) * 2.2;
                  return (
                    <g key={iso3} transform={`translate(${Math.min(shapes.width - r - 1, Math.max(r + 1, p[0]))},${p[1]})`}>
                      <circle r={r} fill="var(--foreground)" stroke="var(--background)" strokeWidth={1} />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={r > 8 ? 9 : 7.5}
                        fontFamily="var(--font-geist-mono), monospace"
                        fontWeight={700}
                        fill="var(--background)"
                      >
                        {list.length}
                      </text>
                    </g>
                  );
                })}
              </g>
            ) : null}
          </svg>

          {hovered ? (
            <div
              className="pointer-events-none absolute z-10 border-2 border-border bg-popover text-popover-foreground px-2 py-1 font-mono text-xs shadow-brutal-sm"
              style={{
                left: `${(hovered.x / shapes.width) * 100}%`,
                top: `calc(${(hovered.y / shapes.height) * 100}% + 2.25rem)`,
                transform: hovered.x > shapes.width * 0.7 ? 'translate(-110%, -50%)' : 'translate(12px, -50%)',
              }}
            >
              <p className="font-bold">{countryName(hovered.iso3)}</p>
              <p>{view.describe(hovered.iso3)}</p>
              {layer.kind !== 'societies' && societiesByCountry.has(hovered.iso3) ? (
                <p className="text-muted-foreground">
                  {societiesByCountry.get(hovered.iso3)!.length} societ
                  {societiesByCountry.get(hovered.iso3)!.length === 1 ? 'y' : 'ies'}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* Layer tiles */}
          <div className="border-t-2 border-border p-3 space-y-2">
            <p className="font-mono text-xs sm:text-sm font-bold text-center">Select a layer to see it on the map</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-11 gap-1.5">
              {LAYERS.map((l, i) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayerId(l.id)}
                  aria-pressed={l.id === layer.id}
                  title={l.label}
                  className={cn(
                    'border-2 border-border px-1.5 py-2 font-mono text-[11px] leading-tight text-left min-h-14 break-words hyphens-auto flex flex-col justify-between transition-colors',
                    l.id === layer.id ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'
                  )}
                >
                  <span className="opacity-60">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-bold">{l.tile}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Projects without a country */}
      <section className={cn(panel, 'p-4 sm:p-5 space-y-3')}>
        <h2 className="font-mono text-lg font-bold">Global and online projects ({unmapped.length})</h2>
        <p className="font-mono text-xs text-muted-foreground">
          These projects list no country, only a reach such as Global, so they have no place on the map.
        </p>
        <ul className="flex flex-wrap gap-2">
          {unmapped.map((s) => (
            <li key={s.slug}>
              <Link
                href={`/societies/${s.slug}`}
                className="inline-block border-2 border-border px-2 py-1 font-mono text-xs hover:bg-muted"
              >
                {s.name}
                {s.location ? <span className="text-muted-foreground"> · {s.location}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="font-mono text-xs text-muted-foreground">
        Country data last fetched {INDICATORS_GENERATED_AT}. Borders: Natural Earth via world-atlas.
      </p>
    </div>
  );
}

function svgPoint(e: React.MouseEvent<SVGElement>) {
  const svg = e.currentTarget.ownerSVGElement ?? (e.currentTarget as unknown as SVGSVGElement);
  const rect = svg.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * shapes.width,
    y: ((e.clientY - rect.top) / rect.height) * shapes.height,
  };
}

interface LayerView {
  fill: Map<string, string>;
  legend: { label: string; color: string }[];
  describe: (iso3: string) => string;
  top: { iso3: string; label: string }[];
  year: string | null;
}

function buildView(layer: MapLayer, societiesByCountry: Map<string, MapSociety[]>): LayerView {
  const fill = new Map<string, string>();
  const hosts = [...societiesByCountry.keys()];

  if (layer.kind === 'societies') {
    for (const [iso3, list] of societiesByCountry) fill.set(iso3, RAMP[classOf(list.length, SOCIETY_BREAKS)]);
    const top = [...societiesByCountry.entries()]
      .sort((a, b) => b[1].length - a[1].length || countryName(a[0]).localeCompare(countryName(b[0])))
      .slice(0, 10)
      .map(([iso3, list]) => ({ iso3, label: String(list.length) }));
    return {
      fill,
      legend: [
        ...SOCIETY_LABELS.map((label, i) => ({ label: `${label} societ${label === '1' ? 'y' : 'ies'}`, color: RAMP[i] })),
        { label: 'None listed', color: NO_DATA },
      ],
      describe: (iso3) => {
        const n = societiesByCountry.get(iso3)?.length ?? 0;
        return n ? `${n} societ${n === 1 ? 'y' : 'ies'}` : 'No societies listed';
      },
      top,
      year: null,
    };
  }

  if (layer.kind === 'category') {
    const colorOf = new Map(layer.categories.map((c) => [c.value, c]));
    for (const [iso3, { v }] of Object.entries(layer.values)) {
      const c = colorOf.get(v);
      if (c) fill.set(iso3, c.color);
    }
    return {
      fill,
      legend: [
        ...layer.categories.map((c) => ({ label: c.label, color: c.color })),
        { label: layer.missingLabel, color: NO_DATA },
      ],
      describe: (iso3) => {
        const v = layer.values[iso3]?.v;
        return v ? colorOf.get(v)?.label ?? v : layer.missingLabel;
      },
      top: hosts
        .map((iso3) => ({ iso3, label: layer.values[iso3] ? colorOf.get(layer.values[iso3].v)?.label ?? '' : layer.missingLabel }))
        .sort((a, b) => countryName(a.iso3).localeCompare(countryName(b.iso3))),
      year: null,
    };
  }

  // Numeric: quintiles across all countries with data
  const entries = Object.entries(layer.values);
  const breaks = quintileBreaks(entries.map(([, x]) => x.v));
  for (const [iso3, { v }] of entries) fill.set(iso3, RAMP[classOf(v, breaks)]);
  const ranked = [...entries].sort((a, b) => b[1].v - a[1].v);
  const rank = new Map(ranked.map(([iso3], i) => [iso3, i + 1]));
  const years = entries.map(([, x]) => x.y).sort();
  const year = years.length ? years[years.length - 1] : null;
  const bounds = [-Infinity, ...breaks, Infinity];
  const legend = RAMP.map((color, i) => {
    const lo = bounds[i];
    const hi = bounds[i + 1];
    const label =
      lo === -Infinity ? `< ${layer.format(hi)}` : hi === Infinity ? `≥ ${layer.format(lo)}` : `${layer.format(lo)} – ${layer.format(hi)}`;
    return { label, color };
  }).reverse();
  legend.push({ label: 'No data', color: NO_DATA });

  return {
    fill,
    legend,
    describe: (iso3) => {
      const x = layer.values[iso3];
      return x ? `${layer.format(x.v)} · rank ${rank.get(iso3)}/${entries.length}` : 'No data';
    },
    top: hosts
      .filter((iso3) => layer.values[iso3])
      .sort((a, b) => layer.values[b].v - layer.values[a].v)
      .map((iso3) => ({ iso3, label: layer.format(layer.values[iso3].v) })),
    year,
  };
}

function CountryDetail({
  iso3,
  societies,
  onClose,
  onPickLayer,
  activeLayerId,
  societiesByCountry,
}: {
  iso3: string;
  societies: MapSociety[];
  onClose: () => void;
  onPickLayer: (id: string) => void;
  activeLayerId: string;
  societiesByCountry: Map<string, MapSociety[]>;
}) {
  return (
    <div className="p-4 space-y-3 bg-muted/40">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-mono text-base font-bold">{countryName(iso3)}</h3>
        <button type="button" onClick={onClose} aria-label="Close country" className="p-0.5 hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-1">
        <p className="font-mono text-xs font-bold">Societies ({societies.length})</p>
        {societies.length ? (
          <ul className="space-y-0.5">
            {societies
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((s) => (
                <li key={s.slug}>
                  <Link href={`/societies/${s.slug}`} className="font-mono text-xs underline hover:no-underline">
                    {s.name}
                  </Link>
                </li>
              ))}
          </ul>
        ) : (
          <p className="font-mono text-xs text-muted-foreground">None listed yet.</p>
        )}
      </div>

      <div className="space-y-1">
        <p className="font-mono text-xs font-bold">Country data</p>
        <ul className="space-y-0.5">
          {LAYERS.filter((l) => l.kind !== 'societies').map((l) => {
            const view = buildView(l, societiesByCountry);
            return (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => onPickLayer(l.id)}
                  className={cn(
                    'w-full flex justify-between gap-2 font-mono text-xs px-1 py-0.5 text-left hover:bg-muted',
                    l.id === activeLayerId && 'bg-muted font-bold'
                  )}
                >
                  <span>{l.tile}</span>
                  <span className="text-right text-muted-foreground">{view.describe(iso3)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
