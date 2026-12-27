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
  /** Heading the layer sits under in the country panel. Absent for the societies layer. */
  group?: LayerGroup;
}

export type LayerGroup = 'Governance' | 'Living' | 'Economy' | 'Practical' | 'Size' | 'Nature';
export const LAYER_GROUPS: LayerGroup[] = ['Governance', 'Living', 'Economy', 'Practical', 'Size', 'Nature'];

export interface NumericLayer extends BaseLayer {
  kind: 'numeric';
  values: NumericValues;
  format: (v: number) => string;
  /** Set where a low value is the good end, so green and rank 1 go to the lowest. */
  lowerIsBetter?: true;
}

export interface CategoryLayer extends BaseLayer {
  kind: 'category';
  values: CategoryValues;
  /** level: 2 = open end (green), 1 = middle, 0 = closed end (brown) */
  categories: { value: string; label: string; level: 0 | 1 | 2 }[];
  /** Shown in the legend for countries the source does not list */
  missingLabel: string;
}

export interface SocietiesLayer extends BaseLayer {
  kind: 'societies';
}

export type MapLayer = NumericLayer | CategoryLayer | SocietiesLayer;

/** Sources that give one long-run figure per country, with no year attached */
const undated = (values: Record<string, number>): NumericValues =>
  Object.fromEntries(Object.entries(values).map(([iso3, v]) => [iso3, { v, y: '' }]));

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
    group: 'Governance',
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
    group: 'Governance',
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
    group: 'Governance',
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
    id: 'hdi',
    group: 'Living',
    kind: 'numeric',
    label: 'Human Development Index',
    tile: 'Development',
    description:
      'A combined score for health, education and income, from 0 (low) to 1 (very high human development).',
    source: 'UN Development Programme, via Our World in Data',
    sourceUrl: 'https://ourworldindata.org/grapher/human-development-index',
    values: indicators.hdi as NumericValues,
    format: (v) => v.toFixed(3),
  },
  {
    id: 'lifeExpectancy',
    group: 'Living',
    kind: 'numeric',
    label: 'Life expectancy',
    tile: 'Life expectancy',
    description: 'Years a newborn would live if current death rates stayed the same throughout its life.',
    source: 'UN World Population Prospects, via World Bank',
    sourceUrl: 'https://data.worldbank.org/indicator/SP.DYN.LE00.IN',
    values: indicators.lifeExpectancy as NumericValues,
    format: (v) => `${v.toFixed(1)} yrs`,
  },
  {
    id: 'urban',
    group: 'Living',
    kind: 'numeric',
    label: 'Urban population',
    tile: 'Urban share',
    description: 'Share of people living in urban areas, as each country defines them.',
    source: 'UN World Urbanization Prospects, via World Bank',
    sourceUrl: 'https://data.worldbank.org/indicator/SP.URB.TOTL.IN.ZS',
    values: indicators.urban as NumericValues,
    format: (v) => `${Math.round(v)}%`,
  },
  {
    id: 'stability',
    group: 'Governance',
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
    group: 'Practical',
    kind: 'numeric',
    lowerIsBetter: true,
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
    group: 'Practical',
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
    group: 'Living',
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
    group: 'Living',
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
    group: 'Practical',
    kind: 'category',
    label: 'Crypto legality',
    tile: 'Crypto',
    description:
      'Legal status of cryptocurrency as summarised on Wikipedia. "Restricted" covers countries where holding is allowed but use, trading or banks are limited.',
    source: 'Wikipedia, Legality of cryptocurrency by country or territory',
    sourceUrl: indicators.cryptoSource,
    values: indicators.crypto as CategoryValues,
    categories: [
      { value: 'legal', label: 'Legal', level: 2 },
      { value: 'restricted', label: 'Restricted', level: 1 },
      { value: 'banned', label: 'Banned', level: 0 },
    ],
    missingLabel: 'Not listed',
  },
  {
    id: 'nomadVisa',
    group: 'Practical',
    kind: 'category',
    label: 'Digital nomad visa',
    tile: 'Nomad visa',
    description:
      'Countries the Wikipedia article on digital nomads describes as offering a dedicated remote-work visa. The article covers only some of the 40+ programmes, so "Not listed" does not mean no visa exists.',
    source: 'Wikipedia, Digital nomad',
    sourceUrl: indicators.nomadVisaSource,
    values: indicators.nomadVisa as CategoryValues,
    categories: [{ value: 'yes', label: 'Has a nomad visa', level: 2 }],
    missingLabel: 'Not listed',
  },
  {
    id: 'priceLevel',
    group: 'Economy',
    kind: 'numeric',
    lowerIsBetter: true,
    label: 'Price level',
    tile: 'Cost of living',
    description:
      'How expensive everyday household spending is compared with the United States, which is 100. Worked out from the purchasing power parity rate for household consumption divided by the market exchange rate.',
    source: 'World Bank, International Comparison Program',
    sourceUrl: 'https://data.worldbank.org/indicator/PA.NUS.PRVT.PP',
    values: indicators.priceLevel as NumericValues,
    format: (v) => String(Math.round(v)),
  },
  {
    id: 'inflation',
    group: 'Economy',
    kind: 'numeric',
    lowerIsBetter: true,
    label: 'Inflation',
    tile: 'Inflation',
    description: 'Yearly change in consumer prices.',
    source: 'World Bank, World Development Indicators',
    sourceUrl: 'https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG',
    values: indicators.inflation as NumericValues,
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    id: 'unemployment',
    group: 'Economy',
    kind: 'numeric',
    lowerIsBetter: true,
    label: 'Unemployment',
    tile: 'Unemployment',
    description: 'Share of the labour force without work but available for and seeking it, as modelled by the ILO.',
    source: 'ILO, via World Bank',
    sourceUrl: 'https://data.worldbank.org/indicator/SL.UEM.TOTL.ZS',
    values: indicators.unemployment as NumericValues,
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    id: 'homicide',
    group: 'Living',
    kind: 'numeric',
    lowerIsBetter: true,
    label: 'Homicide rate',
    tile: 'Homicides',
    description: 'Intentional homicides per 100,000 people in a year. Lower is safer.',
    source: 'UN Office on Drugs and Crime, via World Bank',
    sourceUrl: 'https://data.worldbank.org/indicator/VC.IHR.PSRC.P5',
    values: indicators.homicide as NumericValues,
    format: (v) => v.toFixed(1),
  },
  {
    id: 'population',
    group: 'Size',
    kind: 'numeric',
    label: 'Population',
    tile: 'Population',
    description: 'Number of people living in the country.',
    source: 'World Bank, World Development Indicators',
    sourceUrl: 'https://data.worldbank.org/indicator/SP.POP.TOTL',
    values: indicators.population as NumericValues,
    format: (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)} M` : `${Math.round(v / 1e3)} k`),
  },
  {
    id: 'density',
    group: 'Size',
    kind: 'numeric',
    label: 'Population density',
    tile: 'Density',
    description: 'People per square kilometre of land.',
    source: 'World Bank, World Development Indicators',
    sourceUrl: 'https://data.worldbank.org/indicator/EN.POP.DNST',
    values: indicators.density as NumericValues,
    format: (v) => `${Math.round(v).toLocaleString('en-US')} /km²`,
  },
  {
    id: 'landArea',
    group: 'Size',
    kind: 'numeric',
    label: 'Land area',
    tile: 'Land area',
    description: 'Area of the country without inland water, in square kilometres.',
    source: 'FAO, via World Bank',
    sourceUrl: 'https://data.worldbank.org/indicator/AG.LND.TOTL.K2',
    values: indicators.landArea as NumericValues,
    format: (v) => `${Math.round(v).toLocaleString('en-US')} km²`,
  },
  {
    id: 'forest',
    group: 'Nature',
    kind: 'numeric',
    label: 'Forest cover',
    tile: 'Forest',
    description: 'Share of the land covered by forest.',
    source: 'FAO, via World Bank',
    sourceUrl: 'https://data.worldbank.org/indicator/AG.LND.FRST.ZS',
    values: indicators.forest as NumericValues,
    format: (v) => `${Math.round(v)}%`,
  },
  {
    id: 'temperature',
    group: 'Nature',
    kind: 'numeric',
    label: 'Average temperature',
    tile: 'Temperature',
    description: 'Average temperature over the year and across the whole country, in degrees Celsius.',
    source: 'Wikipedia, List of countries by average yearly temperature',
    sourceUrl: indicators.temperatureSource,
    values: undated(indicators.temperature as Record<string, number>),
    format: (v) => `${v.toFixed(1)} °C`,
  },
  {
    id: 'rainfall',
    group: 'Nature',
    kind: 'numeric',
    label: 'Average rainfall',
    tile: 'Rainfall',
    description: 'Long-run average depth of rain and snow falling on the country in a year, in millimetres.',
    source: 'FAO, via World Bank',
    sourceUrl: 'https://data.worldbank.org/indicator/AG.LND.PRCP.MM',
    values: indicators.rainfall as NumericValues,
    format: (v) => `${Math.round(v).toLocaleString('en-US')} mm`,
  },
  {
    id: 'elevation',
    group: 'Nature',
    kind: 'numeric',
    label: 'Average elevation',
    tile: 'Elevation',
    description: 'Mean height of the land above sea level, in metres.',
    source: 'Wikipedia, List of countries by average elevation',
    sourceUrl: indicators.elevationSource,
    values: undated(indicators.elevation as Record<string, number>),
    format: (v) => `${Math.round(v).toLocaleString('en-US')} m`,
  },
];

export const INDICATORS_GENERATED_AT = indicators.generatedAt;

/** Score colours: brown for the low end of a layer, green for the high end. Fixed, so they read the same in light and dark mode. */
export const SCORE_RAMP = ['#8a5a3c', '#bd8f62', '#dccf94', '#a8c686', '#6fa85a'];
/** Three steps for category layers: closed, middle, open. */
export const LEVEL_COLORS = [SCORE_RAMP[0], SCORE_RAMP[2], SCORE_RAMP[4]];

/** Relief picture behind the terrain view, drawn in the same projection as the country outlines. */
export const TERRAIN_IMAGE = '/map/terrain-equal-earth.webp';

/** Data drawn on top of the terrain view. */
export const DATA_ORANGE = 'var(--palette-4)';

export const NO_DATA = 'color-mix(in srgb, var(--foreground) 10%, var(--background))';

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
