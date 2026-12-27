#!/usr/bin/env node
/**
 * Builds the terrain picture behind the terrain view of /map.
 *
 *   node scripts/build-map-terrain.mjs <path to NE2_50M_SR_W.tif>
 *
 * The source is Natural Earth II with shaded relief and water (public domain), a
 * 10800 x 5400 world picture in plain longitude/latitude:
 *   https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-2/
 *
 * It is redrawn into the Equal Earth projection the map uses, so the picture lines up with
 * the country outlines, and written to public/map/terrain-equal-earth.webp.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoEqualEarth } from 'd3-geo';
import { feature } from 'topojson-client';
import sharp from 'sharp';

const source = process.argv[2];
if (!source) {
  console.error('Pass the path to NE2_50M_SR_W.tif');
  process.exit(1);
}

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'lib', 'data', 'map');
const OUT = join(ROOT, 'public', 'map');
mkdirSync(OUT, { recursive: true });

const PAD = 4;
/** Output pixels per map unit. The map is 960 units wide, so the picture is 2400 px. */
const SCALE = 2.5;
/** Drawn this many times larger, then shrunk, so coasts and relief come out smooth. */
const OVERSAMPLE = 2;

// The projection, fitted exactly as build-map-data.mjs fits it for the outlines.
const topo110 = require('world-atlas/countries-110m.json');
const world = {
  type: 'FeatureCollection',
  features: feature(topo110, topo110.objects.countries).features.filter((f) => f.id !== '010'),
};
const size = (file) => {
  const { width, height } = JSON.parse(readFileSync(join(DIR, file), 'utf8'));
  return { width, height };
};
const fit = (projection, { width, height }) =>
  projection.fitExtent([[PAD, PAD], [width - PAD, height - PAD]], world);

const equalEarthSize = size('world-shapes.json');
const TARGETS = [
  { file: 'terrain-equal-earth.webp', ...equalEarthSize, projection: fit(geoEqualEarth(), equalEarthSize), rounded: true },
];

const { data: src, info } = await sharp(source, { limitInputPixels: false }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const SW = info.width;
const SH = info.height;
const CH = info.channels;
console.log(`source ${SW} x ${SH}`);

for (const t of TARGETS) {
  const k = SCALE * OVERSAMPLE;
  const W = Math.round(t.width * k);
  const H = Math.round(t.height * k);
  const out = Buffer.alloc(W * H * 4); // transparent where the projection has no Earth

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = (x + 0.5) / k;
      const py = (y + 0.5) / k;
      const ll = t.projection.invert([px, py]);
      if (!ll) continue;
      const [lon, lat] = ll;
      if (!(lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90)) continue;
      if (t.rounded) {
        // Outside the rounded outline the inverse still returns a point: check it maps back.
        const back = t.projection(ll);
        if (!back || Math.abs(back[0] - px) > 0.25 || Math.abs(back[1] - py) > 0.25) continue;
      }

      // Bilinear sample, wrapping around the date line
      const u = ((lon + 180) / 360) * SW - 0.5;
      const v = Math.min(SH - 1, Math.max(0, ((90 - lat) / 180) * SH - 0.5));
      const x0 = Math.floor(u);
      const y0 = Math.floor(v);
      const fx = u - x0;
      const fy = v - y0;
      const xa = ((x0 % SW) + SW) % SW;
      const xb = (xa + 1) % SW;
      const yb = Math.min(SH - 1, y0 + 1);
      const o = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) {
        const top = src[(y0 * SW + xa) * CH + c] * (1 - fx) + src[(y0 * SW + xb) * CH + c] * fx;
        const bottom = src[(yb * SW + xa) * CH + c] * (1 - fx) + src[(yb * SW + xb) * CH + c] * fx;
        out[o + c] = Math.round(top * (1 - fy) + bottom * fy);
      }
      out[o + 3] = 255;
    }
  }

  const result = await sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .resize(Math.round(t.width * SCALE), Math.round(t.height * SCALE), { kernel: 'lanczos3' })
    .webp({ quality: 80, alphaQuality: 90 })
    .toFile(join(OUT, t.file));
  console.log(`${t.file}: ${result.width} x ${result.height}, ${Math.round(result.size / 1024)} KB`);
}
