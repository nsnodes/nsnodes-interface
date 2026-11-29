import indicators from './country-indicators.json';

export type NumericValues = Record<string, { v: number; y: string }>;
export type CategoryValues = Record<string, { v: string; note?: string }>;

interface BaseLayer {
  id: string;
  label: string;
  /** Text on the tile in the bottom bar */
  tile: string;
  description: string;
  source: string;
  sourceUrl: string;
}

export interface NumericLayer extends BaseLayer {
  kind: 'numeric';
  values: NumericValues;
  format: (v: number) => string;
}

export interface CategoryLayer extends BaseLayer {
  kind: 'category';
  values: CategoryValues;
  categories: { value: string; label: string; color: string }[];
  /** Shown in the legend for countries the source does not list */
  missingLabel: string;
}

export interface SocietiesLayer extends BaseLayer {
  kind: 'societies';
}

export type MapLayer = NumericLayer | CategoryLayer | SocietiesLayer;

const wgi = (v: number) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2));
const WGI_URL = 'https://www.worldbank.org/en/publication/worldwide-governance-indicators';

export const LAYERS: MapLayer[] = [
  {
    id: 'societies',
    kind: 'societies',
    label: 'Network societies',
    tile: 'Societies',
    description:
      'How many projects tracked on nsnodes name each country as a location. A project listed in several countries counts in each. Projects listed only as Global appear in the list instead.',
    source: 'nsnodes database',
    sourceUrl: '/societies',
  },
  {
    id: 'regulatory',
    kind: 'numeric',
    label: 'Regulatory quality',
    tile: 'Regulation',
    description:
      'How well the government forms and carries out policies that let private business develop. Used here as a stand-in for economic freedom. Scale runs from about -2.5 (weak) to +2.5 (strong).',
    source: 'World Bank, Worldwide Governance Indicators',
    sourceUrl: WGI_URL,
    values: indicators.regulatory as NumericValues,
    format: wgi,
  },
  {
    id: 'cpi',
    kind: 'numeric',
    label: 'Corruption Perceptions Index',
    tile: 'Corruption',
    description: 'How clean the public sector is perceived to be, from 0 (highly corrupt) to 100 (very clean).',
    source: 'Transparency International, via Our World in Data',
    sourceUrl: 'https://ourworldindata.org/grapher/ti-corruption-perception-index',
    values: indicators.cpi as NumericValues,
    format: (v) => String(Math.round(v)),
  },
  {
    id: 'ruleOfLaw',
    kind: 'numeric',
    label: 'Rule of law',
    tile: 'Rule of law',
    description:
      'Confidence that contracts, property rights, the police and the courts work. Scale runs from about -2.5 (weak) to +2.5 (strong).',
    source: 'World Bank, Worldwide Governance Indicators',
    sourceUrl: WGI_URL,
    values: indicators.ruleOfLaw as NumericValues,
    format: wgi,
  },
  {
    id: 'stability',
    kind: 'numeric',
    label: 'Political stability',
    tile: 'Stability',
    description:
      'Likelihood of political instability or politically motivated violence. Scale runs from about -2.5 (unstable) to +2.5 (stable).',
    source: 'World Bank, Worldwide Governance Indicators',
    sourceUrl: WGI_URL,
    values: indicators.stability as NumericValues,
    format: wgi,
  },
  {
    id: 'tax',
    kind: 'numeric',
    label: 'Tax revenue',
    tile: 'Tax burden',
    description:
      'Central government tax revenue as a share of GDP. Lower means a lighter overall tax burden. Excludes social contributions and local taxes.',
    source: 'World Bank, World Development Indicators',
    sourceUrl: 'https://data.worldbank.org/indicator/GC.TAX.TOTL.GD.ZS',
    values: indicators.tax as NumericValues,
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    id: 'passport',
    kind: 'numeric',
    label: 'Passport strength',
    tile: 'Passport',
    description:
      'Number of destinations a citizen can enter visa-free, with a visa on arrival or with an electronic travel authorisation.',
    source: 'Passport Index dataset (ilyankou, GitHub)',
    sourceUrl: 'https://github.com/ilyankou/passport-index-dataset',
    values: indicators.passport as NumericValues,
    format: (v) => String(v),
  },
  {
    id: 'internet',
    kind: 'numeric',
    label: 'Internet access',
    tile: 'Internet',
    description: 'Share of the population using the internet.',
    source: 'World Bank, World Development Indicators',
    sourceUrl: 'https://data.worldbank.org/indicator/IT.NET.USER.ZS',
    values: indicators.internet as NumericValues,
    format: (v) => `${Math.round(v)}%`,
  },
  {
    id: 'gdpPerCapita',
    kind: 'numeric',
    label: 'GDP per capita',
    tile: 'Wealth',
    description: 'Gross domestic product per person, in current US dollars. A rough guide to income levels and cost of living.',
    source: 'World Bank, World Development Indicators',
    sourceUrl: 'https://data.worldbank.org/indicator/NY.GDP.PCAP.CD',
    values: indicators.gdpPerCapita as NumericValues,
    format: (v) => `$${Math.round(v).toLocaleString('en-US')}`,
  },
  {
    id: 'crypto',
    kind: 'category',
    label: 'Crypto legality',
    tile: 'Crypto',
    description:
      'Legal status of cryptocurrency as summarised on Wikipedia. "Restricted" covers countries where holding is allowed but use, trading or banks are limited.',
    source: 'Wikipedia, Legality of cryptocurrency by country or territory',
    sourceUrl: indicators.cryptoSource,
    values: indicators.crypto as CategoryValues,
    categories: [
      { value: 'legal', label: 'Legal', color: 'var(--palette-1)' },
      { value: 'restricted', label: 'Restricted', color: 'var(--palette-8)' },
      { value: 'banned', label: 'Banned', color: 'var(--palette-9)' },
    ],
    missingLabel: 'Not listed',
  },
  {
    id: 'nomadVisa',
    kind: 'category',
    label: 'Digital nomad visa',
    tile: 'Nomad visa',
    description:
      'Countries the Wikipedia article on digital nomads describes as offering a dedicated remote-work visa. The article covers only some of the 40+ programmes, so "Not listed" does not mean no visa exists.',
    source: 'Wikipedia, Digital nomad',
    sourceUrl: indicators.nomadVisaSource,
    values: indicators.nomadVisa as CategoryValues,
    categories: [{ value: 'yes', label: 'Has a nomad visa', color: 'var(--palette-2)' }],
    missingLabel: 'Not listed',
  },
];

export const INDICATORS_GENERATED_AT = indicators.generatedAt;

/** Five sequential shades, mixed into the page background so they work in light and dark mode. */
export const RAMP = [28, 46, 64, 82, 100].map(
  (p) => `color-mix(in oklch, var(--palette-2) ${p}%, var(--background))`
);
export const NO_DATA = 'color-mix(in oklch, var(--foreground) 10%, var(--background))';

/** Quintile breaks: returns the four upper bounds of the first four classes. */
export function quintileBreaks(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return [];
  return [0.2, 0.4, 0.6, 0.8].map((q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]);
}

export function classOf(v: number, breaks: number[]): number {
  let i = 0;
  while (i < breaks.length && v >= breaks[i]) i++;
  return i;
}
