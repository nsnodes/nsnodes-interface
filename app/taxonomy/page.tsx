import type { Metadata } from 'next';

export const metadata: Metadata = {
  // Unlinked while the team reviews it: reachable by URL only
  robots: { index: false, follow: false },
  title: 'Taxonomy of New Societies | nsnodes.com',
  description:
    'How nsnodes classifies network societies, pop-up cities, villages and zones: six facets, a handful of forms, and how they drive the map, the radar and your character.',
};

type Row = { name: string; text: string };

const OLD_CATEGORIES: { name: string; describes: string }[] = [
  { name: 'Popup City', describes: 'Time (how long it lasts)' },
  { name: 'Special Zone', describes: 'Legal standing' },
  { name: 'Freedom Community', describes: 'Purpose (values)' },
  { name: 'Regenerative Village Network', describes: 'Purpose and presence at once' },
  { name: 'Intentional Community', describes: 'Social form' },
  { name: 'DAO', describes: 'Governance tool' },
  { name: 'Software', describes: 'Not a society: a supplier' },
  { name: 'Startup', describes: 'Not a society: a company' },
  { name: 'Unclassified', describes: 'Whatever did not fit' },
];

const PRINCIPLES: Row[] = [
  { name: 'One question per facet', text: 'Each facet answers one question. A society gets one value per facet, never two answers mixed in one label.' },
  { name: 'Observable', text: 'Every value can be checked from the outside: a lease, a law, a calendar, a headcount. No marketing words.' },
  { name: 'Few values', text: 'Six values at most per facet, so a person can hold the whole scheme in their head.' },
  { name: 'Stable, except stage', text: 'Most values rarely change. Stage is meant to move, and the map can show that history.' },
  { name: 'Useful for a decision', text: 'Each facet must help someone choose: where to go, what to join, what to fund.' },
  { name: 'Labels come last', text: 'Names like "pop-up city" are shortcuts for a pattern of facets. If people disagree on a name, the facts underneath stay the same.' },
];

const FACETS: { name: string; question: string; values: Row[] }[] = [
  {
    name: 'Presence',
    question: 'Where does it exist?',
    values: [
      { name: 'Online', text: 'Lives on the internet only: chat, forum, DAO.' },
      { name: 'Network of places', text: 'Several sites or nodes, linked by one community.' },
      { name: 'One place', text: 'A single site you can travel to.' },
    ],
  },
  {
    name: 'Time',
    question: 'How long does it last?',
    values: [
      { name: 'Event', text: 'Days. A conference, a festival, a summit.' },
      { name: 'Season', text: 'Weeks to months, often repeating. What people call a pop-up city.' },
      { name: 'Permanent', text: 'Meant to last, with people who stay.' },
    ],
  },
  {
    name: 'Standing',
    question: 'What law backs it?',
    values: [
      { name: 'Informal', text: 'No legal entity yet. A group of people.' },
      { name: 'Private', text: 'A company, co-op, foundation or land title under ordinary law.' },
      { name: 'Zone', text: 'Special rules granted by a host country: SEZ, charter, free zone.' },
      { name: 'Claim', text: 'Declares its own sovereignty without recognition.' },
      { name: 'Recognised', text: 'Recognised by other states, or a state itself.' },
    ],
  },
  {
    name: 'Stage',
    question: 'How far has it got?',
    values: [
      { name: 'Idea', text: 'A plan, a paper or a website.' },
      { name: 'Community', text: 'Active members, no land.' },
      { name: 'Land', text: 'Has a site, bought or leased.' },
      { name: 'Residents', text: 'People live there all year.' },
      { name: 'City', text: 'Thousands of residents and its own services.' },
    ],
  },
  {
    name: 'Purpose',
    question: 'What do members share? (one or two)',
    values: [
      { name: 'Freedom', text: 'Self-governance, exit, new rules.' },
      { name: 'Ecology', text: 'Regeneration, land, food, low impact.' },
      { name: 'Builders', text: 'Technology, startups, research.' },
      { name: 'Wellbeing', text: 'Health, longevity, spirituality.' },
      { name: 'Lifestyle', text: 'Remote work, travel, cost of living.' },
      { name: 'Culture', text: 'Art, faith, heritage, a shared identity.' },
    ],
  },
  {
    name: 'Entry',
    question: 'How do you get in?',
    values: [
      { name: 'Open', text: 'Anyone can come or join.' },
      { name: 'Paid', text: 'A ticket, rent or membership fee.' },
      { name: 'Application', text: 'You apply and are selected or vouched for.' },
      { name: 'Citizenship', text: 'A stake, KYC or oath that makes you a member with rights.' },
    ],
  },
];

const FORMS: { name: string; pattern: string; examples: string }[] = [
  { name: 'Network society', pattern: 'Online · Community · Informal or Private', examples: 'Online-first groups crowdfunding toward land' },
  { name: 'Node network', pattern: 'Network of places · Permanent', examples: 'Coliving and hub chains with one membership' },
  { name: 'Pop-up city', pattern: 'One place (moves each time) · Season', examples: 'Zuzalu and the villages it inspired' },
  { name: 'Hub', pattern: 'One place · Permanent · Paid · no shared governance', examples: 'Coliving houses, coworking campuses' },
  { name: 'Village', pattern: 'One place · Permanent · Private · Residents · under ~500 people', examples: 'Ecovillages, intentional communities' },
  { name: 'Startup city', pattern: 'One place · Permanent · Zone', examples: 'Charter cities and SEZ developments' },
  { name: 'Micronation', pattern: 'Claim', examples: 'Self-declared countries' },
  { name: 'Digital nation', pattern: 'Online · Citizenship · Private or Recognised', examples: 'E-residency programmes, digital citizenships' },
];

const PERSONALITIES: { name: string; wants: string; filter: string }[] = [
  { name: 'Explorer', wants: 'Try a new way of living for a few weeks', filter: 'Time: Season · Entry: Open or Paid' },
  { name: 'Builder', wants: 'Ship a company among other founders', filter: 'Purpose: Builders · Presence: One place' },
  { name: 'Settler', wants: 'Move for good and put down roots', filter: 'Time: Permanent · Stage: Residents or City' },
  { name: 'Sovereign', wants: 'Live under better rules', filter: 'Standing: Zone, Claim or Recognised · high Autonomy' },
  { name: 'Regenerator', wants: 'Work the land with others', filter: 'Purpose: Ecology · Stage: Land or Residents' },
  { name: 'Nomad', wants: 'Good wifi, good people, good price', filter: 'Purpose: Lifestyle · Form: Hub or Node network' },
  { name: 'Seeker', wants: 'Health, meaning and belonging', filter: 'Purpose: Wellbeing or Culture · high Belonging' },
];

const EXAMPLES: { name: string; cells: string[] }[] = [
  { name: 'Próspera', cells: ['One place', 'Permanent', 'Zone (contested)', 'Residents', 'Freedom, Builders', 'Application'] },
  { name: 'Zuzalu (2023)', cells: ['One place', 'Season', 'Private', 'Community', 'Builders, Wellbeing', 'Application'] },
  { name: 'Liberland', cells: ['One place', 'Permanent', 'Claim', 'Land', 'Freedom', 'Citizenship'] },
  { name: 'Traditional Dream Factory', cells: ['One place', 'Permanent', 'Private', 'Residents', 'Ecology, Culture', 'Paid'] },
  { name: 'Octave (planned)', cells: ['One place', 'Permanent', 'Private, then Zone', 'Idea', 'Ecology, Freedom', 'Application'] },
];

const QUESTIONS = [
  'Is Presence the right first split, or should Time come first, since it decides which map view a society appears on?',
  'Do we keep Software and Startups on the map at all, or move them to an Ecosystem layer that is not pinned?',
  'Should Purpose allow two values, or force one so the map colours stay readable?',
  'Who sets the values: our team, the society itself, or residents voting, with disagreement shown?',
  'What headcount turns a Village into a City: 500, 1,000, 5,000?',
  'Should the radar scores move into the taxonomy, or stay separate as "how it feels" next to "what it is"?',
];

const h2 = 'text-xl sm:text-2xl font-bold font-mono';
const card = 'border-2 border-border bg-card p-5 shadow-brutal-sm';
const th = 'text-left font-mono text-xs uppercase tracking-wider text-muted-foreground px-3 py-2 border-b-2 border-border';
const td = 'px-3 py-2 border-b border-border align-top text-sm';

export default function TaxonomyPage() {
  return (
    <div className="space-y-14 max-w-5xl mx-auto">
      <section className="space-y-4 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Working draft · for discussion</p>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold font-mono">[ TAXONOMY ]</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto font-mono text-sm sm:text-base">
          {'How nsnodes classifies new societies. Six facets describe what a society is. A few named forms make the map readable. The radar says how it feels, and your character says what you are looking for.'}
        </p>
      </section>

      <section className="space-y-4">
        <h2 className={h2}>[ WHY CHANGE ]</h2>
        <p className="text-sm text-muted-foreground max-w-3xl">
          {'Today every society gets one category. But the nine categories each answer a different question, so one place can belong to several, and two of them are not societies at all.'}
        </p>
        <div className="overflow-x-auto border-2 border-border">
          <table className="w-full">
            <thead><tr><th className={th}>Current category</th><th className={th}>What it really describes</th></tr></thead>
            <tbody>
              {OLD_CATEGORIES.map((c) => (
                <tr key={c.name}><td className={`${td} font-mono font-bold`}>{c.name}</td><td className={td}>{c.describes}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm max-w-3xl">
          <strong>{'The fix:'}</strong>{' split the one category into independent facets, then name the common patterns.'}
        </p>
      </section>

      <section className="space-y-4">
        <h2 className={h2}>[ PRINCIPLES ]</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PRINCIPLES.map((p) => (
            <div key={p.name} className={card}>
              <h3 className="font-mono font-bold">{p.name}</h3>
              <p className="text-sm text-muted-foreground mt-1">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className={h2}>[ THE SIX FACETS ]</h2>
        <p className="text-sm text-muted-foreground max-w-3xl">{'Every society gets one value per facet. Headcount (residents and online members, counted separately) is recorded as a number, not a facet.'}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FACETS.map((f, i) => (
            <div key={f.name} className={card}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-mono font-bold text-lg">{`${i + 1}. ${f.name}`}</h3>
                <span className="font-mono text-xs text-muted-foreground">{f.question}</span>
              </div>
              <dl className="mt-3 space-y-2">
                {f.values.map((v) => (
                  <div key={v.name} className="grid grid-cols-[8.5rem_1fr] gap-2 text-sm">
                    <dt className="font-mono font-bold">{v.name}</dt>
                    <dd className="text-muted-foreground">{v.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className={h2}>[ FORMS ]</h2>
        <p className="text-sm text-muted-foreground max-w-3xl">{'Forms are the names people already use, defined as patterns of facets. They become the colours on the map. Software, startups and funds move to a separate Ecosystem layer: they serve societies but are not societies.'}</p>
        <div className="overflow-x-auto border-2 border-border">
          <table className="w-full">
            <thead><tr><th className={th}>Form</th><th className={th}>Pattern</th><th className={th}>Examples</th></tr></thead>
            <tbody>
              {FORMS.map((f) => (
                <tr key={f.name}>
                  <td className={`${td} font-mono font-bold whitespace-nowrap`}>{f.name}</td>
                  <td className={`${td} font-mono text-xs`}>{f.pattern}</td>
                  <td className={`${td} text-muted-foreground`}>{f.examples}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className={h2}>[ HOW IT FITS TOGETHER ]</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className={card}>
            <h3 className="font-mono font-bold">Map: what it is</h3>
            <p className="text-sm text-muted-foreground mt-1">{'Colour shows the form. Filters use the facets, so a visitor can go from thousands of projects to the few that match. Time and presence decide the view: places to visit, events, or the online network.'}</p>
          </div>
          <div className={card}>
            <h3 className="font-mono font-bold">Radar: how it feels</h3>
            <p className="text-sm text-muted-foreground mt-1">{'The six radar scores (belonging, autonomy, quality of life, purpose, economic opportunity, scalability) rate the experience, from residents and visitors. They stay separate from the facts.'}</p>
          </div>
          <div className={card}>
            <h3 className="font-mono font-bold">Character: who you are</h3>
            <p className="text-sm text-muted-foreground mt-1">{'Pick a character and the map pre-sets its filters and radar weights. The same taxonomy, seen through what you want.'}</p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className={h2}>[ CHARACTERS ]</h2>
        <div className="overflow-x-auto border-2 border-border">
          <table className="w-full">
            <thead><tr><th className={th}>Character</th><th className={th}>Wants</th><th className={th}>Map filter</th></tr></thead>
            <tbody>
              {PERSONALITIES.map((p) => (
                <tr key={p.name}>
                  <td className={`${td} font-mono font-bold`}>{p.name}</td>
                  <td className={td}>{p.wants}</td>
                  <td className={`${td} font-mono text-xs text-muted-foreground`}>{p.filter}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className={h2}>[ WORKED EXAMPLES ]</h2>
        <p className="text-sm text-muted-foreground max-w-3xl">{'A first pass to test the facets, not final values.'}</p>
        <div className="overflow-x-auto border-2 border-border">
          <table className="w-full">
            <thead>
              <tr>
                <th className={th}>Society</th>
                {FACETS.map((f) => <th key={f.name} className={th}>{f.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {EXAMPLES.map((e) => (
                <tr key={e.name}>
                  <td className={`${td} font-mono font-bold whitespace-nowrap`}>{e.name}</td>
                  {e.cells.map((c, i) => <td key={i} className={td}>{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4 pb-8">
        <h2 className={h2}>[ OPEN QUESTIONS ]</h2>
        <ol className="list-decimal pl-6 space-y-2 text-sm">
          {QUESTIONS.map((q) => <li key={q}>{q}</li>)}
        </ol>
      </section>
    </div>
  );
}
