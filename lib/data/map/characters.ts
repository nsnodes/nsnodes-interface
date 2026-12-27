/**
 * "Choose your character" for /map.
 *
 * The 16 types and the four sliders come from the Cartographers "Find your network
 * state" quiz. That quiz scores 13 projects by hand. Here every society is placed on
 * the same four sliders from fields the database already has, so nothing is scored
 * by hand:
 *
 *   place  Online (-) to On the ground (+)   the society's type
 *   focus  The rules (-) to The people (+)   Belonging minus Autonomy
 *   role   Join in (-) to Build things (+)   Economic opportunity minus Quality of life
 *   risk   Settled (-) to Frontier (+)       the inverse of Scalability
 *
 * [ASSUMPTION] These are stand-ins approved for a first version. Risk is the weakest:
 * Scalability measures how a society handles growth, not how finished it is. The radar
 * scores also tend to move together, so the three derived sliders are measured against
 * the average society (z-scores), not against zero. Treat matches as experimental.
 */

export const AXES = ['place', 'focus', 'role', 'risk'] as const;
export type Axis = (typeof AXES)[number];
export type Scores = Record<Axis, number>; // each -2..+2

export const AXIS_INFO: Record<Axis, { label: string; low: string; high: string }> = {
  place: { label: 'Where you live', low: 'Online', high: 'On the ground' },
  focus: { label: 'What matters most', low: 'The rules', high: 'The people' },
  role: { label: 'What you do there', low: 'Join in', high: 'Build things' },
  risk: { label: 'How finished it should be', low: 'Settled', high: 'Frontier' },
};

// Letters 1-2 pick the noun (place, focus), letters 3-4 the adjective (role, risk).
export const TYPE_NOUNS = [
  { code: 'GP', name: 'Villager' },
  { code: 'GR', name: 'Free-Zone Settler' },
  { code: 'OP', name: 'Cloud Tribesperson' },
  { code: 'OR', name: 'Digital Sovereign' },
] as const;
export const TYPE_ADJECTIVES = [
  { code: 'JS', name: 'Easygoing' },
  { code: 'JF', name: 'Adventurous' },
  { code: 'BS', name: 'Steady' },
  { code: 'BF', name: 'Pioneering' },
] as const;

/** Which end of each slider a letter stands for. */
const LETTER: Record<string, [Axis, 1 | -1]> = {
  G: ['place', 1],
  O: ['place', -1],
  P: ['focus', 1],
  R: ['focus', -1],
  B: ['role', 1],
  J: ['role', -1],
  F: ['risk', 1],
  S: ['risk', -1],
};

/** "On the ground · The people" for a two-letter half of a type code. */
export function describeCode(code: string): string {
  return [...code]
    .map((c) => {
      const [axis, sign] = LETTER[c];
      return sign > 0 ? AXIS_INFO[axis].high : AXIS_INFO[axis].low;
    })
    .join(' · ');
}

export function characterName(code: string): string {
  const noun = TYPE_NOUNS.find((n) => n.code === code.slice(0, 2));
  const adjective = TYPE_ADJECTIVES.find((a) => a.code === code.slice(2));
  return noun && adjective ? `${adjective.name} ${noun.name}` : code;
}

/** A type sits one step from the middle on each slider. */
function targetOf(code: string): Scores {
  const t: Scores = { place: 0, focus: 0, role: 0, risk: 0 };
  for (const c of code) {
    const [axis, sign] = LETTER[c];
    t[axis] = sign;
  }
  return t;
}

const PLACE_BY_TYPE: Record<string, number> = { Physical: 2, Popup: 1, Decentralized: -1, Online: -2 };

export interface Scorable {
  type: string;
  scalability?: number;
  autonomy?: number;
  qol?: number;
  belonging?: number;
  economic?: number;
}

function zScores(values: (number | null)[]): (number | null)[] {
  const known = values.filter((v): v is number => v !== null);
  if (known.length === 0) return values.map(() => null);
  const mean = known.reduce((a, b) => a + b, 0) / known.length;
  const sd = Math.sqrt(known.reduce((a, b) => a + (b - mean) ** 2, 0) / known.length);
  return values.map((v) => (v === null ? null : sd === 0 ? 0 : Math.max(-2, Math.min(2, (v - mean) / sd))));
}

const diff = (a?: number, b?: number) => (a == null || b == null ? null : a - b);

/** Places every society on the four sliders. Null when a society lacks the fields. */
export function scoreSocieties(societies: Scorable[]): (Scores | null)[] {
  const focus = zScores(societies.map((s) => diff(s.belonging, s.autonomy)));
  const role = zScores(societies.map((s) => diff(s.economic, s.qol)));
  const risk = zScores(societies.map((s) => (s.scalability == null ? null : -s.scalability)));
  return societies.map((s, i) => {
    const place = PLACE_BY_TYPE[s.type];
    if (place === undefined || focus[i] === null || role[i] === null || risk[i] === null) return null;
    return { place, focus: focus[i]!, role: role[i]!, risk: risk[i]! };
  });
}

// Furthest a society can be from a type: 3 steps on each of the four sliders.
const MAX_DISTANCE = Math.sqrt(AXES.length * 9);

/** 0-100: how close a society sits to a type. */
export function matchScore(code: string, scores: Scores): number {
  const t = targetOf(code);
  const d = Math.sqrt(AXES.reduce((sum, a) => sum + (t[a] - scores[a]) ** 2, 0));
  return Math.round(100 * (1 - d / MAX_DISTANCE));
}
