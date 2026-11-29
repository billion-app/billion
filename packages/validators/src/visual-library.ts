/**
 * The drawings Billion keeps ready for records that have no picture of their
 * own. The art is hand drawn in the app; this file says what each one shows and
 * when it may be used, so the writers and the phone apply the same rules.
 *
 * A drawing names a record's subject. It must never suggest who is right, who
 * is guilty or how something will turn out.
 */
export const VISUAL_KEYS = [
  "health",
  "housing",
  "wildfire",
  "water",
  "energy",
  "transport",
  "schools",
  "work",
  "money",
  "courts",
  "safety",
  "prisons",
  "technology",
  "nature",
  "farming",
  "voting",
  "borders",
  "military",
  "families",
  "town",
] as const;

export type VisualKey = (typeof VISUAL_KEYS)[number];

export const VISUAL_LIBRARY: Record<
  VisualKey,
  { shows: string; useWhen: string; words: RegExp }
> = {
  health: {
    shows: "a clinic with a red cross",
    useWhen: "medical care, health coverage, medicines or public health",
    words:
      /\b(health(care)?|medical|medicare|medicaid|hospitals?|nurses?|doctors?|drugs?|prescriptions?|mental|disease|clinics?|patients?)\b/gi,
  },
  housing: {
    shows: "homes with a key",
    useWhen: "homes, rent, building houses or homelessness",
    words:
      /\b(housing|homes?|rent(al|ers?)?|tenants?|landlords?|mortgages?|homeless(ness)?|zoning|dwellings?)\b/gi,
  },
  wildfire: {
    shows: "a fire in the hills",
    useWhen: "wildfires, fire damage or fire prevention",
    words: /\b(wildfires?|fires?|firefight(ers?|ing)|burn(ed|ing)?)\b/gi,
  },
  water: {
    shows: "a tap and waves",
    useWhen: "drinking water, rivers, dams, drought or sewers",
    words:
      /\b(water(ways?|shed)?|drought|rivers?|dams?|sewers?|flood(s|ing)?|irrigation|groundwater)\b/gi,
  },
  energy: {
    shows: "a wind turbine and power lines",
    useWhen: "electricity, fuel, power companies or utility bills",
    words:
      /\b(energy|electric(ity|al)?|power|utilit(y|ies)|oil|gas|solar|wind|nuclear|pipelines?|fuel)\b/gi,
  },
  transport: {
    shows: "a bus on a road",
    useWhen: "roads, buses, trains, cars, planes or ports",
    words:
      /\b(transport(ation)?|transit|roads?|highways?|bridges?|vehicles?|rail(road|way)?s?|trains?|bus(es)?|airports?|aviation|traffic|ports?|drivers?)\b/gi,
  },
  schools: {
    shows: "a school with a bell",
    useWhen: "schools, colleges, teachers or students",
    words:
      /\b(schools?|students?|teachers?|education(al)?|college|universit(y|ies)|classrooms?|tuition)\b/gi,
  },
  work: {
    shows: "a hard hat and tools",
    useWhen: "jobs, pay, unions or safety at work",
    words:
      /\b(workers?|work(force|place)|employ(ees?|ers?|ment)|wages?|labor|unions?|jobs?|pension|overtime|sick leave)\b/gi,
  },
  money: {
    shows: "coins and a bill",
    useWhen: "taxes, budgets, banks, loans or public spending",
    words:
      /\b(tax(es|ation|payers?)?|budget|appropriations?|bonds?|banks?|loans?|credit|financ(e|ial)|fees?|debt|spending|capital|funds?)\b/gi,
  },
  courts: {
    shows: "a courthouse with scales",
    useWhen: "how courts work, judges, lawsuits or legal rights",
    words:
      /\b(courts?|judges?|judicial|lawsuits?|attorneys?|juror?s?|legal aid|civil actions?)\b/gi,
  },
  safety: {
    shows: "a fire station with a shield",
    useWhen: "police, emergency services or public safety",
    words:
      /\b(police|law enforcement|emergenc(y|ies)|public safety|first responders?|ambulances?|disasters?|firearms?|guns?)\b/gi,
  },
  prisons: {
    shows: "a window with bars and open sky",
    useWhen:
      "prisons, jails, parole or release programs as a policy subject; never for one person's criminal case",
    words:
      /\b(prisons?|jails?|inmates?|incarcerat\w+|parole|probation|correction(s|al)|sentencing)\b/gi,
  },
  technology: {
    shows: "a computer chip",
    useWhen: "computers, the internet, data, phones or artificial intelligence",
    words:
      /\b(technology|artificial intelligence|automated|algorithm\w*|data|internet|broadband|cyber\w*|software|digital|online|privacy|social media|telecom\w*)\b/gi,
  },
  nature: {
    shows: "a coast with trees",
    useWhen: "land, wildlife, coasts, pollution or the climate",
    words:
      /\b(environment(al)?|coast(al)?|wildlife|forests?|parks?|climate|pollution|conservation|hazardous|waste|oceans?|marine|emissions?|recycling)\b/gi,
  },
  farming: {
    shows: "a barn and fields",
    useWhen: "farms, food, crops, animals raised for food or fishing",
    words:
      /\b(farm(s|ers?|ing)?|agricultur\w+|crops?|food|livestock|ranch(es|ing)?|fisher(y|ies)|nutrition)\b/gi,
  },
  voting: {
    shows: "a ballot box",
    useWhen: "elections, voting, campaigns or districts",
    words:
      /\b(elections?|electoral|voting|voters?|ballots?|campaigns?|redistricting|polls?)\b/gi,
  },
  borders: {
    shows: "a passport and a globe",
    useWhen: "immigration, citizenship, visas or crossing borders",
    words:
      /\b(immigra\w+|borders?|visas?|asylum|refugees?|citizenship|passports?|customs|tariffs?|trade)\b/gi,
  },
  military: {
    shows: "a medal and a star",
    useWhen: "the armed forces, veterans or national defense",
    words:
      /\b(military|veterans?|defense|armed forces|army|navy|air force|national guard|servicemembers?)\b/gi,
  },
  families: {
    shows: "an adult and a child's hands holding a heart",
    useWhen: "children, parents, child care, older people or family services",
    words:
      /\b(child(ren|care)?|famil(y|ies)|parents?|youth|foster|adoption|seniors?|elder(ly)?|disabilit(y|ies))\b/gi,
  },
  town: {
    shows: "a town hall on a green",
    useWhen: "a city or county's own government, charter or local offices",
    words:
      /\b(city|town|county|municipal(ity)?|charter|selectboard|district|commission(ers?)?|local government)\b/gi,
  },
};

const hits = (text: string, key: VisualKey) =>
  text.match(VISUAL_LIBRARY[key].words)?.length ?? 0;

/**
 * The drawing a record's own words point to, or nothing when they point to no
 * subject, or to two equally. A title counts for more than a description, and
 * the subject before a title's colon counts most.
 */
export function matchVisual(title: string, description = ""): VisualKey | null {
  const colon = title.indexOf(":");
  const subject = colon > 0 ? title.slice(0, colon) : title;
  const scores = VISUAL_KEYS.map((key) => {
    const specific = key === "town" ? 1 : 2;
    return {
      key,
      // Nearly every local act names its town, so "town" counts for less.
      score:
        hits(subject, key) * specific * 2 +
        hits(title, key) * specific +
        hits(description, key),
    };
  }).sort((a, b) => b.score - a.score);
  const [best, next] = scores;
  if (!best || best.score < 2 || best.score === next?.score) return null;
  return best.key;
}

/**
 * A writer's choice, kept only when it is a real drawing and the record's words
 * mention its subject.
 */
export function groundedVisual(
  choice: unknown,
  text: string,
): VisualKey | null {
  const key = VISUAL_KEYS.find((candidate) => candidate === choice);
  return key && hits(text, key) > 0 ? key : null;
}
