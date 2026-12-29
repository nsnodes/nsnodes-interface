'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { colorOf, type AtlasSociety } from '@/lib/map/atlas-data';

// The Network view: projects with no map. Left to right is how grounded in a place
// they are (from the society type); bottom to top is the autonomy score from the
// nsnodes radar. Both are real fields, so the chart moves when the data does.

const COLUMNS = [
  { kind: 'Online', title: 'Online', sub: 'Lives on the internet' },
  { kind: 'Decentralized', title: 'Spread out', sub: 'Many places at once' },
  { kind: 'Popup', title: 'Pop-up', sub: 'Appears for a season' },
  { kind: 'Physical', title: 'Permanent', sub: 'A place, location not set' },
] as const;

const PAD = { top: 64, right: 24, bottom: 64, left: 64 };
const R = 7.5;

interface Dot {
  s: AtlasSociety;
  x: number;
  y: number;
}

export default function SpectrumChart({
  societies,
  selectedId,
  hoverId,
  onSelect,
  onHover,
}: {
  societies: AtlasSociety[];
  selectedId: number | null;
  hoverId: number | null;
  onSelect: (id: number) => void;
  onHover: (id: number | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 520 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(320, e.contentRect.width), h: Math.max(380, e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scored = useMemo(() => societies.filter((s) => s.autonomy != null), [societies]);
  const [lo, hi] = useMemo(() => {
    const v = scored.map((s) => s.autonomy as number);
    if (!v.length) return [0, 100];
    return [Math.max(0, Math.floor((Math.min(...v) - 5) / 10) * 10), Math.min(100, Math.ceil((Math.max(...v) + 5) / 10) * 10)];
  }, [scored]);

  const innerW = size.w - PAD.left - PAD.right;
  const innerH = size.h - PAD.top - PAD.bottom;
  const colW = innerW / COLUMNS.length;
  const yOf = (v: number) => PAD.top + innerH - ((v - lo) / (hi - lo)) * innerH;

  // Beeswarm: within a column, nudge each dot sideways until it clears its neighbours.
  const dots = useMemo<Dot[]>(() => {
    const out: Dot[] = [];
    COLUMNS.forEach((col, ci) => {
      const placed: Dot[] = [];
      const cx = PAD.left + colW * ci + colW / 2;
      const here = scored.filter((s) => s.kind === col.kind).sort((a, b) => (b.autonomy as number) - (a.autonomy as number));
      for (const s of here) {
        const y = yOf(s.autonomy as number);
        let x = cx;
        for (let step = 0; step < 60; step++) {
          const off = Math.ceil(step / 2) * (R * 1.1) * (step % 2 ? 1 : -1);
          const cand = cx + off;
          if (placed.every((p) => (p.x - cand) ** 2 + (p.y - y) ** 2 >= (R * 2 + 1.5) ** 2)) {
            x = cand;
            break;
          }
        }
        const d = { s, x: Math.max(PAD.left + R, Math.min(PAD.left + innerW - R, x)), y };
        placed.push(d);
        out.push(d);
      }
    });
    return out;
    // yOf and colW derive from size, lo and hi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scored, size.w, size.h, lo, hi]);

  const ticks = useMemo(() => {
    const t: number[] = [];
    for (let v = lo; v <= hi; v += 10) t.push(v);
    return t;
  }, [lo, hi]);

  const focus = dots.find((d) => d.s.id === (hoverId ?? selectedId));
  const unscored = societies.length - scored.length;

  return (
    <div ref={box} className="absolute inset-0 select-none">
      <svg width={size.w} height={size.h} role="group" aria-label="Network projects by grounding and autonomy" className="block">
        {/* Column bands */}
        {COLUMNS.map((c, i) => (
          <g key={c.kind}>
            <rect x={PAD.left + colW * i} y={PAD.top} width={colW} height={innerH} fill={i % 2 ? 'rgba(148,163,184,0.04)' : 'rgba(148,163,184,0.09)'} />
            <text x={PAD.left + colW * i + colW / 2} y={PAD.top - 30} textAnchor="middle" className="fill-white" fontSize="13" fontWeight="600">
              {c.title}
              <tspan className="fill-slate-500" fontWeight="400" fontFamily="var(--font-mono), monospace" fontSize="11">
                {'  '}
                {societies.filter((s) => s.kind === c.kind).length}
              </tspan>
            </text>
            <text x={PAD.left + colW * i + colW / 2} y={PAD.top - 14} textAnchor="middle" className="fill-slate-500" fontSize="10.5">
              {c.sub}
            </text>
          </g>
        ))}

        {/* Y grid */}
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={PAD.left + innerW} y1={yOf(v)} y2={yOf(v)} stroke="rgba(148,163,184,0.16)" strokeDasharray={v === lo || v === hi ? undefined : '2 4'} />
            <text x={PAD.left - 10} y={yOf(v) + 3.5} textAnchor="end" className="fill-slate-500" fontSize="10" fontFamily="var(--font-mono), monospace">
              {v}
            </text>
          </g>
        ))}
        <text x={14} y={PAD.top + innerH / 2} transform={`rotate(-90 14 ${PAD.top + innerH / 2})`} textAnchor="middle" className="fill-slate-400" fontSize="11" letterSpacing="1.5">
          AUTONOMY SCORE
        </text>
        <text x={PAD.left} y={size.h - 38} className="fill-slate-500" fontSize="10.5">
          ← less tied to a place
        </text>
        <text x={PAD.left + innerW} y={size.h - 38} textAnchor="end" className="fill-slate-500" fontSize="10.5">
          more tied to a place →
        </text>

        {/* Dots */}
        {dots.map(({ s, x, y }) => {
          const on = s.id === selectedId;
          return (
            <g
              key={s.id}
              role="button"
              tabIndex={0}
              aria-label={`${s.name}, ${s.category}, autonomy ${Math.round(s.autonomy as number)}`}
              onClick={() => onSelect(s.id)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(s.id))}
              onMouseEnter={() => onHover(s.id)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(s.id)}
              onBlur={() => onHover(null)}
              className="cursor-pointer outline-none"
            >
              {on && <circle cx={x} cy={y} r={R + 5} fill="none" stroke="#f8fafc" strokeWidth="1.5" />}
              <circle cx={x} cy={y} r={R + 3} fill="transparent" />
              <circle cx={x} cy={y} r={R} fill={colorOf(s.category)} stroke="#020617" strokeWidth="1.5" />
            </g>
          );
        })}

        {/* Label for the hovered or selected dot */}
        {focus && (
          <g pointerEvents="none">
            {(() => {
              const label = focus.s.name;
              const w = Math.min(220, label.length * 7 + 18);
              const left = focus.x + w + 16 > size.w - 8;
              const x0 = left ? focus.x - w - 12 : focus.x + 12;
              return (
                <>
                  <rect x={x0} y={focus.y - 26} width={w} height={34} rx="5" fill="rgba(2,6,23,0.95)" stroke="#334155" />
                  <text x={x0 + 9} y={focus.y - 11} fill="#fff" fontSize="12" fontWeight="600">
                    {label.length > 28 ? label.slice(0, 27) + '…' : label}
                  </text>
                  <text x={x0 + 9} y={focus.y + 2} className="fill-slate-400" fontSize="10" fontFamily="var(--font-mono), monospace">
                    {focus.s.category.toUpperCase()} · {Math.round(focus.s.autonomy as number)}
                  </text>
                </>
              );
            })()}
          </g>
        )}
      </svg>

      <p className="pointer-events-none absolute bottom-3 left-4 right-4 text-[11px] leading-snug text-slate-500">
        Autonomy comes from the nsnodes radar: scored by AI, then moved by quiz votes. Treat it as a first read, not a ranking.
        {unscored > 0 && ` ${unscored} without a score are left off.`}
      </p>
    </div>
  );
}
