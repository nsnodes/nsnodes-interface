#!/usr/bin/env node
/**
 * Builds the static data behind the unlinked /map page.
 *
 *   node scripts/build-map-data.mjs
 *
 * Writes two files into lib/data/map/:
 *   - world-shapes.json        precomputed SVG paths per country (no map library ships to the browser)
 *   - country-indicators.json  one value per country per indicator, with source and year
 *
 * All sources are free and need no key. They change about once a year, so rerun this
 * script occasionally rather than calling the APIs at request time.
 */
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoEqualEarth, geoPath, geoCentroid } from 'd3-geo';
import { feature } from 'topojson-client';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'lib', 'data', 'map');
const UA = { 'User-Agent': 'nsnodes-map-builder' };

const WIDTH = 960;
const HEIGHT = 470;

async function getText(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.text();
}
async function getJson(url) {
  return JSON.parse(await getText(url));
}

/** Minimal CSV parser that handles quoted fields. */
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}

// ---------------------------------------------------------------------------
// 1. ISO codes: numeric (used by world-atlas) <-> alpha-3 (used by every data source)
// ---------------------------------------------------------------------------
const isoRows = parseCsv(
  await getText('https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.csv')
);
const iso3ByNumeric = new Map();
const countries = {}; // iso3 -> { name, numeric }
for (const r of isoRows) {
  iso3ByNumeric.set(r['country-code'], r['alpha-3']);
  countries[r['alpha-3']] = { name: r.name, numeric: r['country-code'] };
}
// Kosovo has no ISO code; world-atlas gives it no id either, so it simply stays unshaded.

// ---------------------------------------------------------------------------
// 2. Shapes: 110m outlines for the map, 50m only to place dots for micro-states
// ---------------------------------------------------------------------------
const topo110 = require('world-atlas/countries-110m.json');
const topo50 = require('world-atlas/countries-50m.json');
const land110 = feature(topo110, topo110.objects.countries).features.filter((f) => f.id !== '010'); // drop Antarctica
const land50 = feature(topo50, topo50.objects.countries).features;

const projection = geoEqualEarth().fitExtent(
  [[4, 4], [WIDTH - 4, HEIGHT - 4]],
  { type: 'FeatureCollection', features: land110 }
);
const path = geoPath(projection).digits(1);

/** Label point: centroid of the largest polygon, so Alaska or French Guiana don't drag it off. */
function labelPoint(f) {
  const g = f.geometry;
  let target = f;
  if (g.type === 'MultiPolygon') {
    let best = -1;
    for (const coords of g.coordinates) {
      const poly = { type: 'Polygon', coordinates: coords };
      const a = path.area(poly);
      if (a > best) { best = a; target = poly; }
    }
  }
  const p = projection(geoCentroid(target));
  return [+p[0].toFixed(1), +p[1].toFixed(1)];
}

const shapes = [];
const shaped = new Set();
for (const f of land110) {
  const iso3 = f.id ? iso3ByNumeric.get(f.id) : undefined;
  const d = path(f);
  if (!d) continue;
  shapes.push({ iso3: iso3 ?? null, name: f.properties.name, d, c: labelPoint(f) });
  if (iso3) shaped.add(iso3);
}
// Countries too small for the 110m file get a dot at their centroid.
const dots = [];
for (const f of land50) {
  const iso3 = f.id ? iso3ByNumeric.get(f.id) : undefined;
  if (!iso3 || shaped.has(iso3)) continue;
  const p = projection(geoCentroid(f));
  if (!p) continue;
  dots.push({ iso3, name: f.properties.name, x: +p[0].toFixed(1), y: +p[1].toFixed(1) });
  shaped.add(iso3);
}
// Not even in the 50m file: place by capital coordinates [lon, lat].
const EXTRA_DOTS = { TUV: ['Tuvalu', [179.19, -8.52]] };
for (const [iso3, [name, lonLat]] of Object.entries(EXTRA_DOTS)) {
  if (shaped.has(iso3)) continue;
  const p = projection(lonLat);
  dots.push({ iso3, name, x: +p[0].toFixed(1), y: +p[1].toFixed(1) });
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(
  join(OUT_DIR, 'world-shapes.json'),
  JSON.stringify({ width: WIDTH, height: HEIGHT, shapes, dots, countries })
);
console.log(`shapes: ${shapes.length}, dots: ${dots.length}`);

// ---------------------------------------------------------------------------
// 3. Indicators
// ---------------------------------------------------------------------------
const indicators = {};
const known = (iso3) => Boolean(countries[iso3]); // also drops World Bank aggregates (AFE, EUU...)

async function worldBank(key, code) {
  const [, rows] = await getJson(
    `https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&mrnev=1&per_page=400`
  );
  const values = {};
  for (const r of rows ?? []) {
    if (r.value == null || !known(r.countryiso3code)) continue;
    values[r.countryiso3code] = { v: +r.value.toFixed(2), y: r.date };
  }
  indicators[key] = values;
  console.log(`${key}: ${Object.keys(values).length}`);
}

await worldBank('gdpPerCapita', 'NY.GDP.PCAP.CD');
await worldBank('internet', 'IT.NET.USER.ZS');
await worldBank('tax', 'GC.TAX.TOTL.GD.ZS');
await worldBank('stability', 'GOV_WGI_PV.EST');
await worldBank('ruleOfLaw', 'GOV_WGI_RL.EST');
await worldBank('regulatory', 'GOV_WGI_RQ.EST');
// The World Bank republishes these two from the UN Population Division
await worldBank('lifeExpectancy', 'SP.DYN.LE00.IN'); // World Population Prospects
await worldBank('urban', 'SP.URB.TOTL.IN.ZS'); // World Urbanization Prospects
await worldBank('population', 'SP.POP.TOTL');
await worldBank('density', 'EN.POP.DNST');
await worldBank('landArea', 'AG.LND.TOTL.K2');
await worldBank('forest', 'AG.LND.FRST.ZS');
await worldBank('homicide', 'VC.IHR.PSRC.P5');
await worldBank('inflation', 'FP.CPI.TOTL.ZG');
await worldBank('unemployment', 'SL.UEM.TOTL.ZS');
await worldBank('rainfall', 'AG.LND.PRCP.MM');

// Price level against the United States (= 100): the purchasing power parity rate for
// household consumption divided by the market exchange rate, both in local currency per
// dollar. The World Bank no longer publishes the ratio itself, so it is worked out here
// from the most recent year that has both.
{
  const series = async (code) => {
    const [, rows] = await getJson(
      `https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&date=2018:2030&per_page=5000`
    );
    const byCountryYear = new Map();
    for (const r of rows ?? []) {
      if (r.value != null && known(r.countryiso3code)) byCountryYear.set(r.countryiso3code + r.date, r.value);
    }
    return byCountryYear;
  };
  const ppp = await series('PA.NUS.PRVT.PP');
  const rate = await series('PA.NUS.FCRF');
  const values = {};
  for (const [key, p] of ppp) {
    const iso3 = key.slice(0, 3);
    const year = key.slice(3);
    const fx = rate.get(key);
    if (!fx || (values[iso3] && +values[iso3].y > +year)) continue;
    values[iso3] = { v: Math.round((p / fx) * 100), y: year };
  }
  indicators.priceLevel = values;
  console.log(`priceLevel: ${Object.keys(values).length}`);
}

// Human Development Index (UNDP), via Our World in Data
{
  const rows = parseCsv(
    await getText('https://ourworldindata.org/grapher/human-development-index.csv?useColumnShortNames=true')
  );
  const values = {};
  for (const r of rows) {
    if (!known(r.code) || r.hdi__sex_total === '') continue;
    if (!values[r.code] || +r.year > +values[r.code].y) values[r.code] = { v: +r.hdi__sex_total, y: r.year };
  }
  indicators.hdi = values;
  console.log(`hdi: ${Object.keys(values).length}`);
}

// Corruption Perceptions Index (Transparency International), via Our World in Data
{
  const rows = parseCsv(
    await getText('https://ourworldindata.org/grapher/ti-corruption-perception-index.csv?useColumnShortNames=true')
  );
  const values = {};
  for (const r of rows) {
    if (!known(r.code) || r.cpi_score === '') continue;
    if (!values[r.code] || +r.year > +values[r.code].y) values[r.code] = { v: +r.cpi_score, y: r.year };
  }
  indicators.cpi = values;
  console.log(`cpi: ${Object.keys(values).length}`);
}

// Passport strength: destinations reachable without a visa applied for in advance
{
  const rows = parseCsv(
    await getText('https://raw.githubusercontent.com/ilyankou/passport-index-dataset/master/passport-index-tidy-iso3.csv')
  );
  const easy = new Set(['visa free', 'visa on arrival', 'eta']);
  const values = {};
  for (const r of rows) {
    if (!known(r.Passport)) continue;
    const req = (r.Requirement ?? '').trim().toLowerCase();
    const n = Number(req);
    const ok = easy.has(req) || (Number.isFinite(n) && n > 0); // numbers = visa-free days; -1 = own country
    values[r.Passport] ??= { v: 0, y: String(new Date().getFullYear()) };
    if (ok) values[r.Passport].v++;
  }
  indicators.passport = values;
  console.log(`passport: ${Object.keys(values).length}`);
}

// Name -> iso3 lookup for parsing Wikipedia country names
const byName = new Map(Object.entries(countries).map(([iso3, c]) => [c.name.toLowerCase(), iso3]));
const WIKI_ALIASES = {
  'united states': 'USA', 'united kingdom': 'GBR', russia: 'RUS', 'south korea': 'KOR', 'north korea': 'PRK',
  iran: 'IRN', vietnam: 'VNM', bolivia: 'BOL', venezuela: 'VEN', tanzania: 'TZA', syria: 'SYR', laos: 'LAO',
  moldova: 'MDA', taiwan: 'TWN', turkey: 'TUR', 'czech republic': 'CZE', czechia: 'CZE', 'ivory coast': 'CIV',
  'democratic republic of the congo': 'COD', 'republic of the congo': 'COG', brunei: 'BRN', 'cape verde': 'CPV',
  'east timor': 'TLS', palestine: 'PSE', 'the bahamas': 'BHS', bahamas: 'BHS', 'the gambia': 'GMB', kosovo: null,
  netherlands: 'NLD', 'macau': 'MAC', 'hong kong': 'HKG', 'north macedonia': 'MKD', micronesia: 'FSM',
  'saint kitts and nevis': 'KNA', 'saint lucia': 'LCA', 'saint vincent and the grenadines': 'VCT',
  'antigua and barbuda': 'ATG', 'cayman islands': 'CYM', 'eswatini': 'SWZ', 'curaçao': 'CUW',
};
function wikiIso3(name) {
  const k = name.trim().toLowerCase().replace(/\s+/g, ' ');
  if (k in WIKI_ALIASES) return WIKI_ALIASES[k];
  return byName.get(k) ?? null;
}
async function wikitext(page) {
  const j = await getJson(
    `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=wikitext&format=json&formatversion=2`
  );
  return j.parse.wikitext;
}

// Crypto legality: Wikipedia "Legality of cryptocurrency by country or territory"
{
  const page = 'Legality_of_cryptocurrency_by_country_or_territory';
  const w = await wikitext(page);
  // Rows look like "| {{flag|X}}\n| {{Yes|Legal}}" or "| {{flag|X}} || {{Yes|Legal}}"
  const re = /\{\{[Ff]lag(?:country|u)?\|([^}|]+)[^}]*\}\}[^\n]*?(?:\n\||\|\|)\s*\{\{\s*([A-Za-z-]+)\s*(?:\|([^}]*))?\}\}/g;
  const status = { Yes: 'legal', 'Yes-No': 'restricted', Partial: 'restricted', No: 'banned' };
  const values = {};
  const unmatched = [];
  let m;
  while ((m = re.exec(w))) {
    const s = status[m[2]];
    if (!s) continue;
    const iso3 = wikiIso3(m[1]);
    if (!iso3) { unmatched.push(m[1]); continue; }
    values[iso3] = { v: s, note: m[3]?.trim() || undefined };
  }
  indicators.crypto = values;
  indicators.cryptoSource = `https://en.wikipedia.org/wiki/${page}`;
  console.log(`crypto: ${Object.keys(values).length}${unmatched.length ? `, unmatched: ${unmatched.join('; ')}` : ''}`);
}

// Digital nomad visas: Wikipedia "Digital nomad", section "Digital nomad visas"
{
  const page = 'Digital_nomad';
  const w = await wikitext(page);
  const start = w.search(/===\s*Digital nomad visas\s*===/);
  const rest = w.slice(start + 10);
  const end = rest.search(/\n==[^=]/);
  const section = end === -1 ? rest : rest.slice(0, end);
  const values = {};
  const unmatched = [];
  for (const [, name] of section.matchAll(/\n====\s*([^=]+?)\s*====/g)) {
    const iso3 = wikiIso3(name);
    if (iso3) values[iso3] = { v: 'yes' };
    else unmatched.push(name);
  }
  indicators.nomadVisa = values;
  indicators.nomadVisaSource = `https://en.wikipedia.org/wiki/${page}#Digital_nomad_visas`;
  console.log(`nomadVisa: ${Object.keys(values).length}${unmatched.length ? `, unmatched: ${unmatched.join('; ')}` : ''}`);
}

// Average yearly temperature in degrees Celsius: Wikipedia. Rows use country-code templates
// such as {{FRA}}, a few of which are not ISO codes.
{
  const page = 'List_of_countries_by_average_yearly_temperature';
  const w = await wikitext(page);
  const NOT_ISO = { BUR: 'BFA', GRE: 'GRC' };
  const values = {};
  const unmatched = [];
  for (const m of w.matchAll(/\{\{([A-Za-z]{2,3})\}\}[^\n]*?\{\{convert\|\s*(-?[\d.]+)\s*\|C\b/g)) {
    const iso3 = NOT_ISO[m[1]] ?? m[1].toUpperCase();
    if (!known(iso3)) { unmatched.push(m[1]); continue; }
    values[iso3] = +(+m[2]).toFixed(1);
  }
  indicators.temperature = values;
  indicators.temperatureSource = `https://en.wikipedia.org/wiki/${page}`;
  console.log(`temperature: ${Object.keys(values).length}${unmatched.length ? `, unmatched: ${unmatched.join('; ')}` : ''}`);
}

// Average elevation in metres: Wikipedia "List of countries by average elevation".
{
  const page = 'List_of_countries_by_average_elevation';
  const w = await wikitext(page);
  const re = /\{\{flag\|([^}|]+)[^}]*\}\}[^\n]*?\{\{convert\|([\d,.]+)\|m\b/g;
  const values = {};
  const unmatched = [];
  let m;
  while ((m = re.exec(w))) {
    const iso3 = wikiIso3(m[1]);
    if (!iso3) { unmatched.push(m[1]); continue; }
    values[iso3] = Math.round(Number(m[2].replace(/,/g, '')));
  }
  indicators.elevation = values;
  indicators.elevationSource = `https://en.wikipedia.org/wiki/${page}`;
  console.log(`elevation: ${Object.keys(values).length}${unmatched.length ? `, unmatched: ${unmatched.join('; ')}` : ''}`);
}

writeFileSync(
  join(OUT_DIR, 'country-indicators.json'),
  JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), ...indicators })
);
console.log('done');
