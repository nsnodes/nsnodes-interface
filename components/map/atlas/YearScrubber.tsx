'use client';

import { Pause, Play } from 'lucide-react';
import { YEAR_FLOOR, type Timeline } from '@/lib/map/atlas-data';

// Histogram + scrubber. Bars show how many societies started each year; the
// handle sets "founded up to"; play sweeps through the years.
export default function YearScrubber({
  timeline,
  yearMax,
  onYearMax,
  playing,
  onTogglePlay,
  showUndated,
  onToggleUndated,
  shown,
}: {
  timeline: Timeline;
  yearMax: number;
  onYearMax: (y: number) => void;
  playing: boolean;
  onTogglePlay: () => void;
  showUndated: boolean;
  onToggleUndated: () => void;
  shown: number;
}) {
  const { buckets, yearCeil, undated } = timeline;
  const peak = Math.max(1, ...buckets.map((b) => b.count));
  const min = YEAR_FLOOR - 1;
  const all = yearMax >= yearCeil;

  return (
    <div className="pointer-events-auto rounded-lg border border-slate-800 bg-slate-950/85 px-3 pt-2 pb-2.5 shadow-2xl shadow-black/40 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
        <span>
          Founded <span className="text-amber-400">{all ? 'any year' : yearMax === min ? `before ${YEAR_FLOOR}` : `≤ ${yearMax}`}</span>
        </span>
        <span className="tabular-nums text-slate-400">{shown} shown</span>
      </div>

      <div className="mt-2 flex items-end gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause timeline' : 'Play timeline'}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-amber-500/50 text-amber-400 transition-colors hover:bg-amber-500 hover:text-slate-950"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-px" />}
        </button>

        <div className="relative min-w-0 flex-1">
          <div className="flex h-9 items-end gap-[3px]" aria-hidden>
            {buckets.map((b) => {
              const on = b.year <= yearMax;
              return (
                <button
                  key={b.year}
                  type="button"
                  tabIndex={-1}
                  onClick={() => onYearMax(b.year)}
                  title={`${b.label}: ${b.count} founded`}
                  className="group relative flex h-full flex-1 items-end"
                >
                  <span
                    className={`w-full rounded-[2px] transition-all duration-300 ${
                      on ? 'bg-amber-500/80 group-hover:bg-amber-400' : 'bg-slate-700/60 group-hover:bg-slate-600'
                    }`}
                    style={{ height: `${Math.max(8, (b.count / peak) * 100)}%` }}
                  />
                </button>
              );
            })}
          </div>
          <input
            type="range"
            min={min}
            max={yearCeil}
            step={1}
            value={yearMax}
            onChange={(e) => onYearMax(Number(e.target.value))}
            aria-label="Show societies founded up to year"
            aria-valuetext={all ? 'Any year' : `Up to ${yearMax}`}
            className="atlas-range mt-1 w-full"
          />
          <div className="flex justify-between font-mono text-[9px] text-slate-600" aria-hidden>
            {buckets.map((b) => (
              <span key={b.year} className={`flex-1 text-center ${b.year === yearMax ? 'text-amber-400' : ''}`}>
                {b.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {undated > 0 && (
        <label className="mt-1.5 flex cursor-pointer items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500 hover:text-slate-300">
          <input type="checkbox" checked={showUndated} onChange={onToggleUndated} className="accent-amber-500" />
          Include {undated} with no founding year
        </label>
      )}
    </div>
  );
}
