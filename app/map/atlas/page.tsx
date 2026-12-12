import type { Metadata } from 'next';
import { getSocieties } from '@/lib/actions/societies';
import { getMapEvents } from '@/lib/actions/events';
import { buildAtlasEvents, buildAtlasSocieties } from '@/lib/map/atlas-build';
import type { EventWindow } from '@/lib/map/atlas-data';
import { LAYERS } from '@/lib/data/map/layers';
import AtlasMapLoader from '@/components/map/atlas/AtlasMapLoader';
import type { ContextChip } from '@/components/map/atlas/AtlasPanel';
import type { Mode } from '@/components/map/atlas/AtlasMap';

export const metadata: Metadata = {
  // Unlinked while the team reviews it: reachable by URL only
  robots: { index: false, follow: false },
  title: 'Network Society Atlas | nsnodes.com',
  description:
    'See where network societies are based and what is happening there. Switch between societies and upcoming events, and see the host country at a glance.',
};

const MODES: Mode[] = ['events', 'societies', 'both'];
const WINDOWS: EventWindow[] = ['7d', '30d', '90d', 'all'];

/** The country layers from /map, as short label/value pairs for the panel. */
function contextFor(iso3: string[]): Record<string, ContextChip[]> {
  const out: Record<string, ContextChip[]> = {};
  for (const iso of new Set(iso3)) {
    const chips: ContextChip[] = [];
    for (const layer of LAYERS) {
      if (layer.kind === 'numeric') {
        const v = layer.values[iso];
        if (v) chips.push({ label: layer.tile, value: layer.format(v.v) });
      } else if (layer.kind === 'category') {
        const v = layer.values[iso];
        const label = v ? layer.categories.find((c) => c.value === v.v)?.label : undefined;
        if (label) chips.push({ label: layer.tile, value: label });
      }
    }
    out[iso] = chips;
  }
  return out;
}

async function loadAtlasData() {
  const [societies, rawEvents] = await Promise.all([getSocieties(), getMapEvents()]);
  const { pinned, unpinned } = buildAtlasSocieties(societies);
  const { events, virtual, noLocation } = buildAtlasEvents(rawEvents, pinned);
  // One timestamp for the whole page, so server and client agree on what is "upcoming".
  return { pinned, unpinned, events, virtual, noLocation, now: Date.now() };
}

export default async function AtlasPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]);

  const { pinned, unpinned, events, virtual, noLocation, now } = await loadAtlasData();

  const mode = MODES.find((m) => m === one('mode')) ?? 'events';
  const win = WINDOWS.find((w) => w === one('when')) ?? '30d';

  return (
    <div className="relative bg-slate-950" style={{ height: 'calc(100dvh - 11rem)', minHeight: 560 }}>
      <AtlasMapLoader
        societies={pinned}
        unpinned={unpinned}
        events={events}
        hiddenEvents={{ virtual, noLocation }}
        now={now}
        countryContext={contextFor(pinned.flatMap((p) => p.iso3))}
        initial={{ mode, win, society: one('society') ?? null }}
      />
    </div>
  );
}
