'use client';

import { forwardRef, useMemo, useState } from 'react';
import { CalendarDays, Globe2, MapPin, Search } from 'lucide-react';
import { colorOf, formatEventDates, type AtlasEvent, type AtlasSociety } from '@/lib/map/atlas-data';

export type Area = { lat: number; lng: number; approximate: boolean }[];

type Result =
  | { type: 'country'; key: string; label: string; sub: string; area: Area }
  | { type: 'place'; key: string; label: string; sub: string; area: Area }
  | { type: 'society'; key: string; label: string; sub: string; society: AtlasSociety }
  | { type: 'event'; key: string; label: string; sub: string; event: AtlasEvent };

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Places first, then societies, then events: "Thailand", "Zuzalu", "hackathon".
const AtlasSearch = forwardRef<
  HTMLInputElement,
  {
    societies: AtlasSociety[];
    events: AtlasEvent[];
    onPickArea: (area: Area) => void;
    onPickSociety: (id: number) => void;
    onPickEvent: (id: number) => void;
  }
>(function AtlasSearch({ societies, events, onPickArea, onPickSociety, onPickEvent }, ref) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);

  const countries = useMemo(() => {
    const m = new Map<string, AtlasSociety[]>();
    for (const p of societies) if (p.country) m.set(p.country, [...(m.get(p.country) ?? []), p]);
    return [...m].map(([c, list]) => ({ c, list }));
  }, [societies]);
  const places = useMemo(() => {
    const m = new Map<string, { country: string; list: AtlasSociety[] }>();
    for (const p of societies) {
      if (!p.place) continue;
      const k = `${p.place}|${p.country}`;
      const e = m.get(k) ?? { country: p.country, list: [] };
      e.list.push(p);
      m.set(k, e);
    }
    return [...m].map(([k, v]) => ({ place: k.split('|')[0], ...v }));
  }, [societies]);

  const results = useMemo<Result[]>(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const has = (v?: string) => !!v && v.toLowerCase().includes(s);
    const out: Result[] = [];
    for (const { c, list } of countries)
      if (has(c)) out.push({ type: 'country', key: `c:${c}`, label: c, sub: plural(list.length, 'society').replace('societys', 'societies'), area: list });
    for (const pl of places)
      if (has(pl.place))
        out.push({ type: 'place', key: `p:${pl.place}:${pl.country}`, label: pl.place, sub: `${pl.country} · ${plural(pl.list.length, 'society').replace('societys', 'societies')}`, area: pl.list });
    for (const p of societies)
      if (has(p.name) || has(p.mission) || has(p.category))
        out.push({ type: 'society', key: `s:${p.id}`, label: p.name, sub: `${p.category} · ${p.place || p.country}`, society: p });
    for (const e of events)
      if (has(e.title) || has(e.networkState))
        out.push({ type: 'event', key: `e:${e.id}`, label: e.title, sub: `${formatEventDates(e.startMs, e.endMs, e.kind)} · ${e.location || e.country}`, event: e });
    return out.slice(0, 9);
  }, [q, countries, places, societies, events]);

  function pick(r: Result) {
    if (r.type === 'society') onPickSociety(r.society.id);
    else if (r.type === 'event') onPickEvent(r.event.id);
    else onPickArea(r.area);
    setQ('');
    setOpen(false);
    (ref as React.RefObject<HTMLInputElement | null>)?.current?.blur();
  }

  return (
    <div className="pointer-events-auto relative w-full sm:w-80">
      <label className="relative block">
        <span className="sr-only">Search places, societies and events</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          ref={ref}
          type="text"
          value={q}
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="atlas-search-results"
          aria-autocomplete="list"
          placeholder="Search a country, city, society or event"
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setCursor(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setCursor((c) => Math.min(results.length - 1, c + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setCursor((c) => Math.max(0, c - 1));
            } else if (e.key === 'Enter' && results[cursor]) {
              pick(results[cursor]);
            } else if (e.key === 'Escape') {
              setQ('');
              e.currentTarget.blur();
            }
          }}
          className="w-full rounded-lg border border-slate-700/80 bg-slate-950/85 py-2.5 pl-9 pr-10 text-sm text-white shadow-2xl shadow-black/40 backdrop-blur-md placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
        />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-700 bg-slate-900 px-1.5 font-mono text-[10px] text-slate-400">
          /
        </kbd>
      </label>

      {open && results.length > 0 && (
        <ul
          id="atlas-search-results"
          role="listbox"
          className="absolute left-0 right-0 top-full z-20 mt-1.5 overflow-hidden rounded-lg border border-slate-700 bg-slate-950/95 py-1 shadow-2xl shadow-black/50 backdrop-blur-md"
        >
          {results.map((r, i) => (
            <li
              key={r.key}
              role="option"
              aria-selected={i === cursor}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(r);
              }}
              onMouseEnter={() => setCursor(i)}
              className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 ${i === cursor ? 'bg-slate-800/80' : ''}`}
            >
              {r.type === 'country' ? (
                <Globe2 className="h-4 w-4 shrink-0 text-amber-400" />
              ) : r.type === 'place' ? (
                <MapPin className="h-4 w-4 shrink-0 text-amber-400" />
              ) : r.type === 'event' ? (
                <CalendarDays className="h-4 w-4 shrink-0 text-amber-300" />
              ) : (
                <span className="mx-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colorOf(r.society.category) }} />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-white">{r.label}</span>
                <span className="block truncate font-mono text-[10px] uppercase tracking-wider text-slate-500">{r.sub}</span>
              </span>
              {i === cursor && <kbd className="font-mono text-[10px] text-slate-500">↵</kbd>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

export default AtlasSearch;
