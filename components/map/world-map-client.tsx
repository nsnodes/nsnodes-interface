'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { getSocietyMedia } from '@/lib/society-media';
import { PanelLeftClose, PanelLeftOpen, Pin, X } from 'lucide-react';
import shapes from '@/lib/data/map/world-shapes.json';
import {
  DATA_ORANGE,
  INDICATORS_GENERATED_AT,
  LAYERS,
  LAYER_GROUPS,
  LEVEL_COLORS,
  NO_DATA,
  SCORE_RAMP,
  TERRAIN_IMAGE,
  classOf,
  quintileBreaks,
  type MapLayer,
} from '@/lib/data/map/layers';
import {
  TYPE_ADJECTIVES,
  TYPE_NOUNS,
  characterName,
  describeCode,
  matchScore,
  type Scores,
} from '@/lib/data/map/characters';
import { cn } from '@/lib/utils';

export interface MapSociety {
  name: string;
  slug: string;
  icon: string | null;
  location: string;
  countries: string[];
  regions: string[];
  type: string;
  category: string;
  /** Where the society sits on the four character sliders, worked out on the server. */
  sliders: Scores | null;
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

/** terrain: a relief picture of the Earth, data in orange on top. score: the fill is the data. */
type ColourMode = 'terrain' | 'score';

const SHAPES = shapes.shapes as Shape[];
const DOTS = shapes.dots as Dot[];
const COUNTRIES = shapes.countries as Record<string, { name: string; numeric: string }>;

/** Marker position per country: label point of its shape, or its dot. */
const ANCHORS = new Map<string, [number, number]>();
for (const s of SHAPES) if (s.iso3) ANCHORS.set(s.iso3, [s.c[0], s.c[1]]);
for (const d of DOTS) ANCHORS.set(d.iso3, [d.x, d.y]);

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
const SOCIETY_LABELS = ['1 society', '2 societies', '3 – 5 societies', '6 – 10 societies', '11+ societies'];

/** Quintiles and ranks per numeric layer. Rank 1 is the best value: the highest, or the lowest where low is good. They depend only on the static data. */
const NUMERIC_STATS = new Map<string, { breaks: number[]; rank: Map<string, number>; n: number; year: string | null }>();
for (const l of LAYERS) {
  if (l.kind !== 'numeric') continue;
  const entries = Object.entries(l.values);
  const ranked = [...entries].sort((a, b) => (l.lowerIsBetter ? a[1].v - b[1].v : b[1].v - a[1].v));
  const years = entries.map(([, x]) => x.y).sort();
  NUMERIC_STATS.set(l.id, {
    breaks: quintileBreaks(entries.map(([, x]) => x.v)),
    rank: new Map(ranked.map(([iso3], i) => [iso3, i + 1])),
    n: entries.length,
    year: years.length ? years[years.length - 1] : null,
  });
}

/** Colours for society types, handed out by how common each type is. */
const TYPE_PALETTE = [4, 2, 1, 8, 3, 7, 9, 6, 5, 10].map((n) => `var(--palette-${n})`);

/** How many character matches to list and ring on the map. */
const TOP_MATCHES = 8;

const panel = 'border-2 border-border bg-card shadow-brutal-md';

export function WorldMapClient({ societies }: { societies: MapSociety[] }) {
  const [layerId, setLayerId] = useState('societies');
  const [mode, setMode] = useState<ColourMode>('terrain');
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [tab, setTab] = useState<'general' | 'nsnodes'>('general');
  const [panelOpen, setPanelOpen] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [types, setTypes] = useState<Set<string>>(new Set()); // empty = every type
  const [noun, setNoun] = useState<string | null>(null);
  const [adjective, setAdjective] = useState<string | null>(null);

  const layer = LAYERS.find((l) => l.id === layerId) ?? LAYERS[0];
  const character = noun && adjective ? noun + adjective : null;

  // Types present in the data, most common first, each with a colour
  const typeList = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of societies) counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, n], i) => ({ name, n, color: TYPE_PALETTE[i % TYPE_PALETTE.length] }));
  }, [societies]);
  const typeColor = useMemo(() => new Map(typeList.map((t) => [t.name, t.color])), [typeList]);

  const active = useMemo(
    () => (types.size === 0 ? societies : societies.filter((s) => types.has(s.category))),
    [societies, types]
  );

  // Societies per country, built once per filter
  const societiesByCountry = useMemo(() => {
    const map = new Map<string, MapSociety[]>();
    for (const s of active) {
      for (const iso3 of s.countries) {
        const list = map.get(iso3) ?? [];
        list.push(s);
        map.set(iso3, list);
      }
    }
    return map;
  }, [active]);

  const mapped = useMemo(() => active.filter((s) => s.countries.length > 0), [active]);
  const unmapped = useMemo(
    () => active.filter((s) => s.countries.length === 0).sort((a, b) => a.name.localeCompare(b.name)),
    [active]
  );

  // Match per society for the chosen character
  const matches = useMemo(() => {
    const bySlug = new Map<string, number>();
    if (!character) return { bySlug, top: [] as { society: MapSociety; match: number }[], countries: new Set<string>() };
    const ranked: { society: MapSociety; match: number }[] = [];
    for (const s of active) {
      if (!s.sliders) continue;
      const match = matchScore(character, s.sliders);
      bySlug.set(s.slug, match);
      ranked.push({ society: s, match });
    }
    ranked.sort((a, b) => b.match - a.match || a.society.name.localeCompare(b.society.name));
    const top = ranked.slice(0, TOP_MATCHES);
    return { bySlug, top, countries: new Set(top.flatMap((m) => m.society.countries)) };
  }, [character, active]);

  const view = useMemo(() => buildView(layer, societiesByCountry, mode), [layer, societiesByCountry, mode]);

  // The panel follows the pointer, and falls back to the pinned country
  const focus = hovered ?? selected;
  const terrain = mode === 'terrain';
  // Outlines and rings: white over the terrain picture, the text colour over the score fills
  const line = terrain ? '#fff' : 'var(--foreground)';
  const showCounts = layer.kind === 'societies' || (mode === 'score' && showMarkers);

  function toggleType(name: string) {
    setTypes((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <h1 className="text-xl sm:text-2xl font-bold font-mono">[ NETWORK SOCIETY MAP ]</h1>
        <p className="text-muted-foreground font-mono text-xs sm:text-sm">
          Find the right place for you. {mapped.length} of {active.length} projects name a country.
        </p>
      </header>

      {/* Choose your character: kept to one row so the map sits high on the page */}
      <section className={cn(panel, 'px-3 py-2 space-y-2')}>
        <div className="flex flex-wrap items-center gap-1.5">
          <h2 className="font-mono text-sm font-bold mr-1.5">
            {character ? `You are: ${characterName(character)}` : 'Choose your character'}
          </h2>
          {TYPE_NOUNS.map((n) => (
            <CharacterButton
              key={n.code}
              name={n.name}
              detail={describeCode(n.code)}
              pressed={noun === n.code}
              onClick={() => setNoun(noun === n.code ? null : n.code)}
            />
          ))}
          <span className="font-mono text-sm text-muted-foreground px-0.5" aria-hidden>
            +
          </span>
          {TYPE_ADJECTIVES.map((a) => (
            <CharacterButton
              key={a.code}
              name={a.name}
              detail={describeCode(a.code)}
              pressed={adjective === a.code}
              onClick={() => setAdjective(adjective === a.code ? null : a.code)}
            />
          ))}
          {noun || adjective ? (
            <button
              type="button"
              onClick={() => {
                setNoun(null);
                setAdjective(null);
              }}
              className="font-mono text-xs underline hover:no-underline ml-1"
            >
              Clear
            </button>
          ) : null}
        </div>

        {character ? (
          <div className="flex items-center gap-2">
            <p
              className="font-mono text-xs font-bold shrink-0"
              title="Experimental: worked out from each society's type and community scores. Ringed on the map."
            >
              Closest matches <span className="font-normal text-muted-foreground">· experimental</span>
            </p>
            <ol className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
              {matches.top.map(({ society, match }) => (
                <li key={society.slug} className="shrink-0">
                  <Link
                    href={`/societies/${society.slug}`}
                    title={society.location}
                    className="inline-flex items-baseline gap-1.5 border-2 border-border px-2 py-0.5 font-mono text-xs whitespace-nowrap hover:bg-muted"
                  >
                    <span className="font-bold">{society.name}</span>
                    <span className="tabular-nums" style={{ color: DATA_ORANGE }}>
                      {match}%
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </section>

      {/* Type filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Filter by type">
        <span className="font-mono text-xs text-muted-foreground mr-1 shrink-0">Type</span>
        <button
          type="button"
          onClick={() => setTypes(new Set())}
          aria-pressed={types.size === 0}
          className={cn(
            'shrink-0 whitespace-nowrap border-2 border-border px-2 py-0.5 font-mono text-xs',
            types.size === 0 ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'
          )}
        >
          All ({societies.length})
        </button>
        {typeList.map((t) => (
          <button
            key={t.name}
            type="button"
            onClick={() => toggleType(t.name)}
            aria-pressed={types.has(t.name)}
            className={cn(
              'shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 border-2 border-border px-2 py-0.5 font-mono text-xs',
              types.has(t.name) ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'
            )}
          >
            <span className="inline-block h-2.5 w-2.5 shrink-0 border border-border" style={{ background: t.color }} />
            {t.name} ({t.n})
          </button>
        ))}
      </div>

      <div className={cn('grid grid-cols-1 lg:items-start gap-4', panelOpen && 'lg:grid-cols-[300px_1fr]')}>
        {/* Side panel */}
        {panelOpen ? (
          <aside className={cn(panel, 'order-2 lg:order-1 flex flex-col divide-y-2 divide-border')}>
            {focus ? (
              <CountryPanel
                iso3={focus}
                pinned={focus === selected}
                onUnpin={() => setSelected(null)}
                tab={tab}
                onTab={setTab}
                societies={societiesByCountry.get(focus) ?? []}
                typeColor={typeColor}
                matchBySlug={matches.bySlug}
                activeLayerId={layer.id}
                onPickLayer={setLayerId}
              />
            ) : (
              <div className="p-3 space-y-1">
                <p className="font-mono text-sm font-bold">Hover a country</p>
                <p className="font-mono text-xs text-muted-foreground">
                  Its details show here. Click to keep them in place.
                </p>
              </div>
            )}

            <div className="p-3 space-y-2">
              <p className="font-mono text-xs">
                <span className="text-muted-foreground uppercase">Layer</span>{' '}
                <span className="font-bold">{layer.label}</span>
                {view.year ? <span className="text-muted-foreground"> · {view.year}</span> : null}
              </p>
              <ul className="space-y-1">
                {view.legend.map((item) => (
                  <li key={item.label} className="flex items-center gap-2 font-mono text-xs">
                    <LegendSwatch item={item} />
                    {item.label}
                  </li>
                ))}
              </ul>
            </div>

            <details className="p-3">
              <summary className="font-mono text-xs font-bold cursor-pointer select-none">About this layer</summary>
              <p className="font-mono text-xs leading-relaxed pt-2">{layer.description}</p>
              <p className="font-mono text-xs text-muted-foreground pt-1">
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
              </p>
            </details>

            {view.top.length > 0 ? (
              <details className="p-3">
                <summary className="font-mono text-xs font-bold cursor-pointer select-none">
                  Host countries ({view.top.length})
                </summary>
                <ol className="space-y-0.5 pt-2">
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
              </details>
            ) : null}
          </aside>
        ) : null}

        {/* Map */}
        <section className={cn(panel, 'order-1 lg:order-2 relative overflow-hidden')}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3">
            <button
              type="button"
              onClick={() => setPanelOpen((o) => !o)}
              aria-expanded={panelOpen}
              className="inline-flex items-center gap-1.5 border-2 border-border px-2 py-1 font-mono text-xs hover:bg-muted"
            >
              {panelOpen ? <PanelLeftClose className="h-3.5 w-3.5" /> : <PanelLeftOpen className="h-3.5 w-3.5" />}
              {panelOpen ? 'Hide panel' : 'Show panel'}
            </button>

            <div className="flex flex-wrap items-center gap-3">
              {mode === 'score' && layer.kind !== 'societies' ? (
                <label className="flex items-center gap-2 font-mono text-xs cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showMarkers}
                    onChange={(e) => setShowMarkers(e.target.checked)}
                    className="accent-current"
                  />
                  Society counts
                </label>
              ) : null}
              <label className="flex items-center gap-1.5 font-mono text-xs">
                <span className="text-muted-foreground">{terrain ? 'Data' : 'Rank by'}</span>
                <select
                  value={layer.id}
                  onChange={(e) => setLayerId(e.target.value)}
                  className="bg-background border-2 border-border px-1.5 py-1 font-mono text-xs"
                >
                  <option value="societies">Network societies</option>
                  {LAYER_GROUPS.map((group) => (
                    <optgroup key={group} label={group}>
                      {LAYERS.filter((l) => l.group === group).map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <div className="flex" role="group" aria-label="Map colours">
                {(
                  [
                    ['terrain', 'Terrain'],
                    ['score', 'Score colours'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    aria-pressed={mode === id}
                    className={cn(
                      'border-2 border-border px-2 py-1 font-mono text-xs -ml-0.5 first:ml-0',
                      mode === id ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${shapes.width} ${shapes.height}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`World map: ${layer.label}`}
            onMouseLeave={() => setHovered(null)}
          >
            {terrain ? (
              <image href={TERRAIN_IMAGE} width={shapes.width} height={shapes.height} preserveAspectRatio="none" />
            ) : null}
            <g>
              {SHAPES.map((s, i) => {
                const iso3 = s.iso3;
                const isLit = iso3 !== null && (iso3 === selected || iso3 === hovered);
                // On the terrain view the picture shows through, and the country under the pointer lights up
                const fill = terrain
                  ? isLit
                    ? 'rgba(255,255,255,0.22)'
                    : 'transparent'
                  : iso3
                    ? view.fill.get(iso3) ?? NO_DATA
                    : NO_DATA;
                const isSelected = iso3 !== null && iso3 === selected;
                const isHovered = iso3 !== null && iso3 === hovered;
                return (
                  <path
                    key={iso3 ?? `x${i}`}
                    d={s.d}
                    fill={fill}
                    stroke={isSelected || isHovered ? line : terrain ? 'rgba(255,255,255,0.55)' : 'var(--background)'}
                    strokeWidth={isSelected ? 1.75 : isHovered ? 1 : 0.5}
                    className={cn(iso3 && 'cursor-pointer')}
                    onClick={() => iso3 && setSelected(iso3 === selected ? null : iso3)}
                    onMouseEnter={() => setHovered(iso3)}
                  />
                );
              })}
            </g>
            {/* Micro-states as dots */}
            <g>
              {DOTS.map((d) => {
                if (!view.has.has(d.iso3) && !societiesByCountry.has(d.iso3)) return null;
                const lit = d.iso3 === selected || d.iso3 === hovered;
                return (
                  <circle
                    key={d.iso3}
                    cx={d.x}
                    cy={d.y}
                    r={3}
                    fill={terrain ? 'rgba(255,255,255,0.35)' : view.fill.get(d.iso3) ?? NO_DATA}
                    stroke={lit ? line : terrain ? 'rgba(255,255,255,0.7)' : 'var(--background)'}
                    strokeWidth={lit ? 1.25 : 0.75}
                    className="cursor-pointer"
                    onClick={() => setSelected(d.iso3 === selected ? null : d.iso3)}
                    onMouseEnter={() => setHovered(d.iso3)}
                  />
                );
              })}
            </g>
            {/* Data on top of the terrain */}
            <g className="pointer-events-none">
              {view.marks.map((m) => {
                const p = ANCHORS.get(m.iso3);
                if (!p) return null;
                return (
                  <circle
                    key={m.iso3}
                    cx={p[0]}
                    cy={p[1]}
                    r={m.r}
                    fill={m.color}
                    fillOpacity={m.opacity}
                    stroke={m.stroke}
                    strokeWidth={0.75}
                  />
                );
              })}
            </g>
            {/* Society count markers */}
            {showCounts ? (
              <g className="pointer-events-none">
                {[...societiesByCountry.entries()].map(([iso3, list]) => {
                  const p = ANCHORS.get(iso3);
                  if (!p) return null;
                  const r = 5 + Math.sqrt(list.length) * 2.2;
                  return (
                    <g key={iso3} transform={`translate(${Math.min(shapes.width - r - 1, Math.max(r + 1, p[0]))},${p[1]})`}>
                      <circle
                        r={r}
                        fill={mode === 'terrain' ? DATA_ORANGE : 'var(--foreground)'}
                        stroke={mode === 'terrain' ? '#fff' : 'var(--background)'}
                        strokeWidth={1}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={r > 8 ? 9 : 7.5}
                        fontFamily="var(--font-geist-mono), monospace"
                        fontWeight={700}
                        fill={mode === 'terrain' ? '#fff' : 'var(--background)'}
                      >
                        {list.length}
                      </text>
                    </g>
                  );
                })}
              </g>
            ) : null}
            {/* Countries hosting the closest character matches */}
            {character ? (
              <g className="pointer-events-none">
                {[...matches.countries].map((iso3) => {
                  const p = ANCHORS.get(iso3);
                  if (!p) return null;
                  const n = societiesByCountry.get(iso3)?.length ?? 1;
                  const r = (showCounts ? 5 + Math.sqrt(n) * 2.2 : 6) + 3.5;
                  return (
                    <circle
                      key={iso3}
                      cx={Math.min(shapes.width - r - 1, Math.max(r + 1, p[0]))}
                      cy={p[1]}
                      r={r}
                      fill="none"
                      stroke={line}
                      strokeWidth={1.75}
                      strokeDasharray="3 2"
                    />
                  );
                })}
              </g>
            ) : null}
          </svg>

          {/* Layer tiles */}
          <div className="border-t-2 border-border p-3 space-y-2">
            <p className="font-mono text-xs sm:text-sm font-bold text-center">Select a layer to see it on the map</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-9 gap-1.5">
              {LAYERS.map((l, i) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayerId(l.id)}
                  aria-pressed={l.id === layer.id}
                  title={l.label}
                  className={cn(
                    'border-2 border-border px-1.5 py-2 font-mono text-[11px] leading-tight text-left min-h-14 flex flex-col justify-between transition-colors',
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
                {matches.bySlug.has(s.slug) ? (
                  <span className="tabular-nums" style={{ color: DATA_ORANGE }}>
                    {' '}
                    · {matches.bySlug.get(s.slug)}%
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="font-mono text-xs text-muted-foreground">
        Country data last fetched {INDICATORS_GENERATED_AT}. Terrain and borders:{' '}
        <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer" className="underline">
          Natural Earth
        </a>
        .
      </p>
    </div>
  );
}

function CharacterButton({
  name,
  detail,
  pressed,
  onClick,
}: {
  name: string;
  detail: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      title={detail}
      className={cn(
        'border-2 border-border px-2 py-0.5 font-mono text-xs font-bold whitespace-nowrap transition-colors',
        pressed ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'
      )}
    >
      {name}
    </button>
  );
}

interface LegendItem {
  label: string;
  color: string;
  /** Radius in px when the item is a dot on the terrain view; absent for a filled square. */
  dot?: number;
  opacity?: number;
  stroke?: string;
}

function LegendSwatch({ item }: { item: LegendItem }) {
  if (item.dot === undefined) {
    return <span className="inline-block h-3.5 w-3.5 border border-border shrink-0" style={{ background: item.color }} />;
  }
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" className="shrink-0" aria-hidden>
      <circle cx={7} cy={7} r={item.dot} fill={item.color} fillOpacity={item.opacity} stroke={item.stroke} strokeWidth={0.75} />
    </svg>
  );
}

interface Mark {
  iso3: string;
  r: number;
  color: string;
  opacity?: number;
  stroke?: string;
}

interface LayerView {
  /** Country fill */
  fill: Map<string, string>;
  /** Countries that have a value on this layer */
  has: Set<string>;
  /** Orange data marks, only on the terrain view */
  marks: Mark[];
  legend: LegendItem[];
  top: { iso3: string; label: string }[];
  year: string | null;
}

/** Dot radius for class 0..4 on the terrain view */
const dotRadius = (cls: number) => 1.6 + cls * 1.05;
/** Category marks on the terrain view: closed, middle, open */
const LEVEL_MARKS: Omit<Mark, 'iso3'>[] = [
  { r: 3.2, color: '#111', stroke: '#fff' },
  { r: 3.2, color: DATA_ORANGE, opacity: 0.35, stroke: DATA_ORANGE },
  { r: 3.2, color: DATA_ORANGE },
];

function buildView(layer: MapLayer, societiesByCountry: Map<string, MapSociety[]>, mode: ColourMode): LayerView {
  const fill = new Map<string, string>();
  const has = new Set<string>();
  const marks: Mark[] = [];
  const terrain = mode === 'terrain';
  const hosts = [...societiesByCountry.keys()];

  if (layer.kind === 'societies') {
    for (const [iso3, list] of societiesByCountry) {
      has.add(iso3);
      if (!terrain) fill.set(iso3, SCORE_RAMP[classOf(list.length, SOCIETY_BREAKS)]);
    }
    return {
      fill,
      has,
      marks, // the count markers are the data on this layer
      legend: terrain
        ? [{ label: 'Societies in the country', color: DATA_ORANGE, dot: 6 }]
        : [...SOCIETY_LABELS.map((label, i) => ({ label, color: SCORE_RAMP[i] })).reverse(), { label: 'None listed', color: NO_DATA }],
      top: [...societiesByCountry.entries()]
        .sort((a, b) => b[1].length - a[1].length || countryName(a[0]).localeCompare(countryName(b[0])))
        .map(([iso3, list]) => ({ iso3, label: String(list.length) })),
      year: null,
    };
  }

  if (layer.kind === 'category') {
    const byValue = new Map(layer.categories.map((c) => [c.value, c]));
    for (const [iso3, { v }] of Object.entries(layer.values)) {
      const c = byValue.get(v);
      if (!c) continue;
      has.add(iso3);
      if (terrain) marks.push({ iso3, ...LEVEL_MARKS[c.level] });
      else fill.set(iso3, LEVEL_COLORS[c.level]);
    }
    return {
      fill,
      has,
      marks,
      legend: terrain
        ? layer.categories.map((c) => {
            const m = LEVEL_MARKS[c.level];
            return { label: c.label, color: m.color, dot: m.r, opacity: m.opacity, stroke: m.stroke };
          })
        : [
            ...layer.categories.map((c) => ({ label: c.label, color: LEVEL_COLORS[c.level] })),
            { label: layer.missingLabel, color: NO_DATA },
          ],
      top: hosts
        .map((iso3) => ({ iso3, label: layer.values[iso3] ? byValue.get(layer.values[iso3].v)?.label ?? '' : layer.missingLabel }))
        .sort((a, b) => countryName(a.iso3).localeCompare(countryName(b.iso3))),
      year: null,
    };
  }

  // Numeric: quintiles across all countries with data
  const stats = NUMERIC_STATS.get(layer.id)!;
  // Colour and dot size follow how good a value is, so green and large always mean good
  const good = (cls: number) => (layer.lowerIsBetter ? 4 - cls : cls);
  for (const [iso3, { v }] of Object.entries(layer.values)) {
    const cls = good(classOf(v, stats.breaks));
    has.add(iso3);
    if (terrain) marks.push({ iso3, r: dotRadius(cls), color: DATA_ORANGE, stroke: '#fff' });
    else fill.set(iso3, SCORE_RAMP[cls]);
  }
  const bounds = [-Infinity, ...stats.breaks, Infinity];
  const legend: LegendItem[] = SCORE_RAMP.map((_, i) => {
    const lo = bounds[i];
    const hi = bounds[i + 1];
    const label =
      lo === -Infinity ? `< ${layer.format(hi)}` : hi === Infinity ? `≥ ${layer.format(lo)}` : `${layer.format(lo)} – ${layer.format(hi)}`;
    return terrain
      ? { label, color: DATA_ORANGE, dot: dotRadius(good(i)), stroke: '#fff' }
      : { label, color: SCORE_RAMP[good(i)] };
  });
  if (!layer.lowerIsBetter) legend.reverse(); // best class first
  if (!terrain) legend.push({ label: 'No data', color: NO_DATA });

  return {
    fill,
    has,
    marks,
    legend,
    top: hosts
      .filter((iso3) => layer.values[iso3])
      .sort((a, b) => (layer.lowerIsBetter ? 1 : -1) * (layer.values[a].v - layer.values[b].v))
      .map((iso3) => ({ iso3, label: layer.format(layer.values[iso3].v) })),
    year: stats.year,
  };
}

/** One country's value on a layer, as short text, plus its rank where the layer has one. */
function valueOn(layer: MapLayer, iso3: string): { text: string; rank?: string } {
  if (layer.kind === 'numeric') {
    const x = layer.values[iso3];
    if (!x) return { text: 'No data' };
    const stats = NUMERIC_STATS.get(layer.id)!;
    return { text: layer.format(x.v), rank: `${stats.rank.get(iso3)}/${stats.n}` };
  }
  if (layer.kind === 'category') {
    const v = layer.values[iso3]?.v;
    return { text: v ? layer.categories.find((c) => c.value === v)?.label ?? v : layer.missingLabel };
  }
  return { text: '' };
}

function CountryPanel({
  iso3,
  pinned,
  onUnpin,
  tab,
  onTab,
  societies,
  typeColor,
  matchBySlug,
  activeLayerId,
  onPickLayer,
}: {
  iso3: string;
  pinned: boolean;
  onUnpin: () => void;
  tab: 'general' | 'nsnodes';
  onTab: (t: 'general' | 'nsnodes') => void;
  societies: MapSociety[];
  typeColor: Map<string, string>;
  matchBySlug: Map<string, number>;
  activeLayerId: string;
  onPickLayer: (id: string) => void;
}) {
  const tabs = [
    { id: 'general', label: 'General' },
    { id: 'nsnodes', label: `NSNodes (${societies.length})` },
  ] as const;

  return (
    <div className="bg-muted/40">
      <div className="flex items-start justify-between gap-2 px-3 pt-3">
        <div>
          <h2 className="font-mono text-base font-bold leading-tight">{countryName(iso3)}</h2>
          <p className="font-mono text-[11px] text-muted-foreground">{pinned ? 'Pinned' : 'Click the country to pin it'}</p>
        </div>
        {pinned ? (
          <button type="button" onClick={onUnpin} aria-label="Unpin country" className="p-0.5 hover:bg-muted flex items-center gap-1">
            <Pin className="h-3.5 w-3.5" />
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div role="tablist" aria-label="Country details" className="flex gap-1 px-3 pt-2 border-b-2 border-border">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => onTab(t.id)}
            className={cn(
              'px-2 py-1 font-mono text-xs border-2 border-b-0 border-border -mb-0.5',
              tab === t.id ? 'bg-card font-bold' : 'bg-transparent text-muted-foreground hover:bg-muted'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="p-3 bg-card">
        {tab === 'general' ? (
          <div className="space-y-2">
            {LAYER_GROUPS.map((group) => (
              <div key={group}>
                <p className="font-mono text-[11px] uppercase text-muted-foreground">{group}</p>
                <ul>
                  {LAYERS.filter((l) => l.group === group).map((l) => {
                    const v = valueOn(l, iso3);
                    return (
                      <li key={l.id}>
                        <button
                          type="button"
                          onClick={() => onPickLayer(l.id)}
                          title={`Show ${l.label} on the map`}
                          className={cn(
                            'w-full flex justify-between gap-2 font-mono text-xs px-1 py-0.5 text-left hover:bg-muted',
                            l.id === activeLayerId && 'bg-muted font-bold'
                          )}
                        >
                          <span>{l.tile}</span>
                          <span className="text-right tabular-nums">
                            {v.text}
                            {v.rank ? <span className="text-muted-foreground font-normal"> · #{v.rank}</span> : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        ) : societies.length ? (
          <div className="space-y-3">
            <TypePie societies={societies} typeColor={typeColor} />
            <ul className="space-y-0.5 max-h-52 overflow-y-auto pr-1">
              {societies
                .slice()
                .sort(
                  (a, b) => (matchBySlug.get(b.slug) ?? 0) - (matchBySlug.get(a.slug) ?? 0) || a.name.localeCompare(b.name)
                )
                .map((s) => (
                  <li key={s.slug} className="flex items-center justify-between gap-2 font-mono text-xs">
                    <Link href={`/societies/${s.slug}`} className="flex items-center gap-2 min-w-0 underline hover:no-underline">
                      {(() => {
                        const thumb = getSocietyMedia(s.slug).thumb;
                        return thumb ? (
                          <span className="relative block w-8 h-6 shrink-0 overflow-hidden border border-border bg-muted">
                            <Image src={thumb} alt="" fill sizes="32px" className="object-cover object-center" />
                          </span>
                        ) : null;
                      })()}
                      <span className="truncate">{s.name}</span>
                    </Link>
                    {matchBySlug.has(s.slug) ? (
                      <span className="tabular-nums shrink-0" style={{ color: DATA_ORANGE }}>
                        {matchBySlug.get(s.slug)}%
                      </span>
                    ) : null}
                  </li>
                ))}
            </ul>
          </div>
        ) : (
          <p className="font-mono text-xs text-muted-foreground">No societies listed here yet.</p>
        )}
      </div>
    </div>
  );
}

/** A country's societies split by type. */
function TypePie({ societies, typeColor }: { societies: MapSociety[]; typeColor: Map<string, string> }) {
  const counts = new Map<string, number>();
  for (const s of societies) counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
  const parts = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = societies.length;
  const R = 30;
  const point = (a: number) => `${(R * Math.cos(a)).toFixed(2)},${(R * Math.sin(a)).toFixed(2)}`;

  // Start angle of each slice, clockwise from the top
  const starts: number[] = [];
  parts.reduce((angle, [, n]) => {
    starts.push(angle);
    return angle + (n / total) * Math.PI * 2;
  }, -Math.PI / 2);

  return (
    <div className="flex items-center gap-3">
      <svg width={64} height={64} viewBox="-32 -32 64 64" className="shrink-0" role="img" aria-label="Societies by type">
        {parts.length === 1 ? (
          <circle r={R} fill={typeColor.get(parts[0][0])} stroke="var(--card)" strokeWidth={1} />
        ) : (
          parts.map(([name, n], i) => {
            const start = starts[i];
            const end = start + (n / total) * Math.PI * 2;
            const large = end - start > Math.PI ? 1 : 0;
            return (
              <path
                key={name}
                d={`M0,0L${point(start)}A${R},${R} 0 ${large} 1 ${point(end)}Z`}
                fill={typeColor.get(name)}
                stroke="var(--card)"
                strokeWidth={1}
              />
            );
          })
        )}
      </svg>
      <ul className="space-y-0.5 min-w-0">
        {parts.map(([name, n]) => (
          <li key={name} className="flex items-center gap-1.5 font-mono text-[11px]">
            <span className="inline-block h-2.5 w-2.5 shrink-0 border border-border" style={{ background: typeColor.get(name) }} />
            <span className="truncate">{name}</span>
            <span className="tabular-nums text-muted-foreground">{n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
