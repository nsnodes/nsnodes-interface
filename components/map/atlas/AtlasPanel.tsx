'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { getSocietyMedia } from '@/lib/society-media';
import { ArrowLeft, CalendarDays, ExternalLink, Focus } from 'lucide-react';
import {
  categories,
  colorOf,
  formatCoord,
  formatEventDates,
  type AtlasEvent,
  type AtlasSociety,
  type UnpinnedSociety,
} from '@/lib/map/atlas-data';
import type { Mode } from './AtlasMap';
import { useTicker } from './useTicker';

export interface ContextChip {
  label: string;
  value: string;
}

export type Selection = { t: 's'; society: AtlasSociety } | { t: 'e'; event: AtlasEvent } | null;

interface Props {
  mode: Mode;
  societiesInView: AtlasSociety[];
  eventsInView: AtlasEvent[];
  societiesShown: number;
  eventsShown: number;
  selection: Selection;
  /** Upcoming events per society slug, for the society detail. */
  eventsBySociety: Map<string, AtlasEvent[]>;
  societyBySlug: Map<string, AtlasSociety>;
  countryContext: Record<string, ContextChip[]>;
  unpinned: UnpinnedSociety[];
  hiddenEvents: { virtual: number; noLocation: number };
  onSelectSociety: (id: number) => void;
  onSelectEvent: (id: number) => void;
  onHover: (key: string | null) => void;
  onFitArea: (pts: { lat: number; lng: number; approximate: boolean }[]) => void;
  onBack: () => void;
}

export default function AtlasPanel(props: Props) {
  return (
    <aside className="flex h-full min-h-0 flex-col bg-slate-950 text-slate-200" aria-label="Map details">
      {props.selection ? <Detail {...props} selection={props.selection} /> : <InView {...props} />}
    </aside>
  );
}

function groupByCountry(list: AtlasSociety[]) {
  const m = new Map<string, AtlasSociety[]>();
  for (const p of list) m.set(p.country || 'Elsewhere', [...(m.get(p.country || 'Elsewhere') ?? []), p]);
  return [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}

const KIND_TITLE: Record<string, string> = { Online: 'Online', Decentralized: 'Spread out', Popup: 'Pop-up', Physical: 'Permanent, no place set' };

function groupByKind(list: AtlasSociety[]) {
  const order = ['Online', 'Decentralized', 'Popup', 'Physical'];
  const m = new Map<string, AtlasSociety[]>();
  for (const p of list) m.set(KIND_TITLE[p.kind] ?? p.kind, [...(m.get(KIND_TITLE[p.kind] ?? p.kind) ?? []), p]);
  return [...m].sort((a, b) => order.findIndex((k) => KIND_TITLE[k] === a[0]) - order.findIndex((k) => KIND_TITLE[k] === b[0]));
}

function InView(p: Props) {
  const network = p.mode === 'network';
  const showS = p.mode !== 'events';
  const showE = p.mode === 'events';
  const countS = useTicker(p.societiesInView.length);
  const countE = useTicker(p.eventsInView.length);
  const groups = useMemo(() => (network ? groupByKind(p.societiesInView) : groupByCountry(p.societiesInView)), [network, p.societiesInView]);
  const [openUnpinned, setOpenUnpinned] = useState(false);

  return (
    <div className="atlas-scroll min-h-0 flex-1 overflow-y-auto">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">{network ? 'Network projects' : 'On screen'}</p>
        <p className="mt-0.5 text-sm text-white">
          {network && (
            <>
              <span className="font-mono tabular-nums text-amber-400">{p.societiesInView.length}</span> without a fixed place
            </>
          )}
          {showS && !network && (
            <>
              <span className="font-mono tabular-nums text-amber-400">{countS}</span> of {p.societiesShown} societies
            </>
          )}
          {showS && !network && showE && <span className="text-slate-600"> · </span>}
          {showE && (
            <>
              <span className="font-mono tabular-nums text-amber-300">{countE}</span> of {p.eventsShown} events
            </>
          )}
        </p>
      </header>

      {showE && (
        <section className="px-4 pt-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300">Events</h3>
          {p.eventsInView.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Nothing in this view for the chosen window. Zoom out or widen the window.</p>
          ) : (
            <ul className="mt-1.5 divide-y divide-slate-900">
              {p.eventsInView.slice(0, 60).map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => p.onSelectEvent(e.id)}
                    onMouseEnter={() => p.onHover(`e:${e.id}`)}
                    onMouseLeave={() => p.onHover(null)}
                    className="flex w-full items-start gap-2.5 py-2 text-left hover:bg-slate-900/60"
                  >
                    <CalendarDays className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${e.kind === 'popup' ? 'text-orange-400' : 'text-amber-300'}`} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-white">{e.title}</span>
                      <span className="block truncate font-mono text-[10px] uppercase tracking-wider text-slate-500">
                        {formatEventDates(e.startMs, e.endMs, e.kind)} · {e.location || e.country}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {p.eventsInView.length > 60 && <p className="py-2 font-mono text-[10px] text-slate-600">Showing the first 60. Zoom in to see the rest.</p>}
          {(p.hiddenEvents.virtual > 0 || p.hiddenEvents.noLocation > 0) && (
            <p className="py-2 font-mono text-[10px] leading-relaxed text-slate-600">
              Not on the map: {p.hiddenEvents.virtual} virtual, {p.hiddenEvents.noLocation} with no location.{' '}
              <Link href="/events" className="text-slate-400 underline hover:text-white">
                See all events
              </Link>
            </p>
          )}
        </section>
      )}

      {showS && (
        <section className="px-4 pb-4 pt-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-400">{network ? 'Projects' : 'Places to visit'}</h3>
          {groups.length === 0 && <p className="mt-2 text-sm text-slate-500">No societies in this view.</p>}
          {groups.map(([country, list]) => (
            <div key={country} className="mt-2">
              <button
                type="button"
                onClick={() => !network && p.onFitArea(list)}
                className="group flex w-full items-center justify-between py-1 text-left"
                title={`Fit ${country}`}
              >
                <span className="text-sm font-semibold text-white">{country}</span>
                <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 group-hover:text-slate-300">
                  {list.length}
                  {!network && <Focus className="h-3 w-3" />}
                </span>
              </button>
              <ul>
                {list.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => p.onSelectSociety(s.id)}
                      onMouseEnter={() => p.onHover(`s:${s.id}`)}
                      onMouseLeave={() => p.onHover(null)}
                      className="flex w-full items-center gap-2.5 py-1.5 text-left hover:bg-slate-900/60"
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colorOf(s.category) }} />
                      <span className="min-w-0 flex-1 truncate text-sm text-slate-200">{s.name}</span>
                      <span className="shrink-0 font-mono text-[10px] text-slate-600">{network ? s.category : s.place || s.category}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {p.unpinned.length > 0 && !network && (
            <div className="mt-4 border-t border-slate-900 pt-3">
              <button
                type="button"
                onClick={() => setOpenUnpinned((v) => !v)}
                aria-expanded={openUnpinned}
                className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500 hover:text-slate-300"
              >
                Global or no pin · {p.unpinned.length} {openUnpinned ? '▾' : '▸'}
              </button>
              {openUnpinned && (
                <ul className="mt-1.5">
                  {p.unpinned.map((u) => (
                    <li key={u.slug} className="flex justify-between gap-3 py-1 text-xs">
                      <Link href={`/societies/${u.slug}`} className="truncate text-slate-400 hover:text-white">
                        {u.name}
                      </Link>
                      <span className="shrink-0 text-slate-600">{u.location || 'Global'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      <Key />
    </div>
  );
}

function Detail({ selection, ...p }: Props & { selection: NonNullable<Selection> }) {
  const society = selection.t === 's' ? selection.society : selection.event.societySlug ? p.societyBySlug.get(selection.event.societySlug) : undefined;
  const upcoming = society ? p.eventsBySociety.get(society.slug) ?? [] : [];
  const context = society ? society.iso3.flatMap((iso) => p.countryContext[iso] ?? []) : [];

  return (
    <div className="atlas-scroll min-h-0 flex-1 overflow-y-auto">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-slate-800 bg-slate-950/95 px-3 py-2.5 backdrop-blur">
        <button
          type="button"
          onClick={p.onBack}
          className="flex items-center gap-1.5 rounded px-1.5 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-400 hover:bg-slate-900 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back <kbd className="kbd">Esc</kbd>
        </button>
      </header>

      <div className="space-y-4 px-4 py-4">
        {selection.t === 'e' && (
          <section>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300">
              {selection.event.kind === 'popup' ? 'Pop-up city' : 'Event'}
            </p>
            <h2 className="mt-1 text-lg font-semibold leading-tight text-white">{selection.event.title}</h2>
            <p className="mt-1 text-sm text-slate-300">{formatEventDates(selection.event.startMs, selection.event.endMs, selection.event.kind)}</p>
            <p className="text-sm text-slate-400">
              {selection.event.location || selection.event.country}
              {selection.event.approximate && <span className="text-slate-600"> · pinned at the society, venue not given</span>}
            </p>
            {selection.event.networkState && <p className="mt-1 text-xs text-slate-500">By {selection.event.networkState}</p>}
            {selection.event.url && (
              <a
                href={selection.event.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 rounded border border-amber-500/50 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-amber-400 hover:bg-amber-500 hover:text-slate-950"
              >
                Event page <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </section>
        )}

        {society && (
          <section className={selection.t === 'e' ? 'border-t border-slate-800 pt-4' : ''}>
            {(() => {
              const thumb = getSocietyMedia(society.slug).thumb;
              if (!thumb) return null;
              return (
                <div className="relative mb-3 aspect-[16/9] w-full overflow-hidden rounded border border-slate-800 bg-slate-900">
                  <Image src={thumb} alt={`${society.name} photo`} fill sizes="400px" className="object-cover object-center" />
                </div>
              );
            })()}
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colorOf(society.category) }} />
              {society.category}
              {society.year ? ` · ${society.year}` : ''}
            </p>
            <h2 className="mt-1 text-lg font-semibold leading-tight text-white">{society.name}</h2>
            <p className="text-sm text-slate-400">{society.pinned ? [society.place, society.country].filter(Boolean).join(', ') || society.location : society.location || 'Global'}</p>
            {society.mission && <p className="mt-2 text-sm leading-relaxed text-slate-300">{society.mission}</p>}
            {society.pinned && (
              <p className="mt-2 font-mono text-[10px] tabular-nums text-slate-600">
                {formatCoord(society.lat, society.lng, 2)}
                {society.approximate && ' · approximate'}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/societies/${society.slug}`}
                className="rounded border border-amber-500/50 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-amber-400 hover:bg-amber-500 hover:text-slate-950"
              >
                Society page
              </Link>
              {society.url && (
                <a
                  href={society.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded border border-slate-700 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-300 hover:border-slate-500 hover:text-white"
                >
                  Website <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </section>
        )}

        {society && upcoming.length > 0 && (
          <section className="border-t border-slate-800 pt-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300">Upcoming ({upcoming.length})</h3>
            <ul className="mt-1.5 divide-y divide-slate-900">
              {upcoming.slice(0, 12).map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => p.onSelectEvent(e.id)} className="w-full py-2 text-left hover:bg-slate-900/60">
                    <span className="block truncate text-sm text-white">{e.title}</span>
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-500">
                      {formatEventDates(e.startMs, e.endMs, e.kind)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {context.length > 0 && (
          <section className="border-t border-slate-800 pt-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">Host country</h3>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2">
              {context.map((c) => (
                <div key={c.label}>
                  <dt className="font-mono text-[9px] uppercase tracking-wider text-slate-600">{c.label}</dt>
                  <dd className="text-sm text-slate-200">{c.value}</dd>
                </div>
              ))}
            </dl>
            <Link href="/map" className="mt-2 inline-block font-mono text-[10px] uppercase tracking-wider text-slate-500 underline hover:text-white">
              Compare countries on the map
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}

function Key() {
  return (
    <footer className="border-t border-slate-900 px-4 py-3 font-mono text-[10px] leading-relaxed text-slate-600">
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {categories
          .filter((c) => c !== 'Unclassified')
          .map((c) => (
            <span key={c} className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colorOf(c) }} />
              {c}
            </span>
          ))}
      </div>
      <p className="mt-2">
        Ring = event. Orange ring = multi-week pop-up. Faint dot = approximate location.
        <br />
        <kbd className="kbd">/</kbd> search <kbd className="kbd">0</kbd> fit all <kbd className="kbd">[</kbd>
        <kbd className="kbd">]</kbd> step
      </p>
    </footer>
  );
}
