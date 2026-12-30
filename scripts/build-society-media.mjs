// Builds lib/data/society-media.json from the files in public/societies/.
// A file named <slug>-cover.<ext> or <slug>-thumb.<ext> is picked up
// automatically: drop an image in the folder and the next build uses it.
// Runs before `next build` and `next dev` (see package.json).
import { readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'public', 'societies');
const out = join(root, 'lib', 'data', 'society-media.json');

const PREFERRED = ['.webp', '.jpg', '.jpeg', '.png', '.avif', '.gif'];
const media = {};

for (const file of readdirSync(dir)) {
  const m = file.match(/^(.+)-(cover|thumb)(\.[a-z0-9]+)$/i);
  if (!m) continue;
  const [, slug, kind, ext] = m;
  const rank = PREFERRED.indexOf(ext.toLowerCase());
  if (rank === -1) continue;
  const entry = (media[slug] ??= {});
  const current = entry[`_${kind}Rank`];
  if (current === undefined || rank < current) {
    entry[kind] = `/societies/${file}`;
    entry[`_${kind}Rank`] = rank;
  }
}

const sorted = {};
for (const slug of Object.keys(media).sort()) {
  const { cover, thumb } = media[slug];
  sorted[slug] = { ...(cover && { cover }), ...(thumb && { thumb }) };
}

writeFileSync(out, JSON.stringify(sorted, null, 2) + '\n');
console.log(`society-media: ${Object.keys(sorted).length} societies with images`);
