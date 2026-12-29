'use client';

import dynamic from 'next/dynamic';
import type { AtlasMapProps } from './AtlasMap';

// MapLibre needs the browser; load it only on the client.
const AtlasMap = dynamic(() => import('./AtlasMap'), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center bg-slate-950 font-mono text-xs uppercase tracking-widest text-slate-500">
      Loading map
    </div>
  ),
});

export default function AtlasMapLoader(props: AtlasMapProps) {
  return <AtlasMap {...props} />;
}
