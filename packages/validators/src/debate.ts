/**
 * The Trillion debate: people argue a disputed question by posting arguments
 * and answering one another's exact words.
 *
 * Shared by the database, the API and the app. Names here are the domain's
 * names: a *debate* is one question, a *post* is an argument or a response,
 * a *verb* is what a response does to the words it quotes.
 */
import { z } from "zod/v4";

/** What a response does to its target. Order is the verb bar's order. */
export const RESPONSE_VERBS = [
  "challenge",
  "back_up",
  "ask_proof",
  "condition",
] as const;
export type ResponseVerb = (typeof RESPONSE_VERBS)[number];

/**
 * Every kind of post. `argument` answers the debate's question; `proof`
 * is an author answering a request for proof of their own post.
 */
export const POST_KINDS = ["argument", ...RESPONSE_VERBS, "proof"] as const;
export type PostKind = (typeof POST_KINDS)[number];

/**
 * Verbs that need a passed skills check. Asking for proof and changing your
 * mind stay open, with asking capped before the check.
 */
export const GATED_KINDS = new Set<PostKind>([
  "argument",
  "challenge",
  "back_up",
  "condition",
]);
export const ASK_PROOF_DAILY_CAP = 3;

/** Responses that leave their target's author something to answer. */
export const OBLIGATING_KINDS = new Set<PostKind>([
  "challenge",
  "ask_proof",
  "condition",
]);

/**
 * How an obligation ended. `answered` means the author replied with a post.
 * `conceded` means they conceded to a challenge or condition, which closes
 * their post and its replies. `closed` is any other request on that same
 * post: it closes too, so nothing is left waiting on anyone.
 */
export const RESOLUTIONS = ["answered", "conceded", "closed"] as const;
export type Resolution = (typeof RESOLUTIONS)[number];

/** Requests a person can concede to. Asking for proof has no concession. */
export const CONCEDABLE_KINDS = new Set<PostKind>(["challenge", "condition"]);

/** The side an argument argues. `null` is a mixed argument: no label. */
export const SIDES = ["yes", "no"] as const;
export type Side = (typeof SIDES)[number];

/**
 * Billion's post for one side of a bill is one side of the bill's
 * `content_lens` row: proponents on the left argue Yes, opponents on the
 * right argue No.
 */
export const BILLION_LENS = { yes: "left", no: "right" } as const;
export type BillionLens = (typeof BILLION_LENS)[Side];

/**
 * The words of Billion's post: its points, one paragraph each. The server
 * and the app build it the same way, so words quoted from the app's reading,
 * in any language, are found in the text the server checks them against.
 */
export function billionPostBody(points: readonly { text: string }[]): string {
  return points
    .map((point) => point.text.trim())
    .filter(Boolean)
    .join("\n\n");
}

/**
 * The parts a reader can say changed their mind, by index. On Billion's post
 * each point is one part: points line up in every language and sentences
 * don't, so an index means the same words whatever language it was read in.
 */
export function mindSentences(body: string, byBillion: boolean): string[] {
  return byBillion ? body.split("\n\n").filter(Boolean) : splitSentences(body);
}

/**
 * Ways of reasoning about right and wrong, each with its own debate where
 * disagreement with the framework itself happens once.
 */
export const FRAMEWORKS = [
  "consequences",
  "rights",
  "fairness",
  "character",
  "faith",
] as const;
export type Framework = (typeof FRAMEWORKS)[number];

/** Each framework's own debate question, and its strongest rival. */
export const FRAMEWORK_DEBATES: Record<
  Framework,
  { question: string; rival: Framework }
> = {
  consequences: {
    question: "Should laws be judged by their consequences?",
    rival: "rights",
  },
  rights: {
    question: "Are some things wrong to do to a person whatever the result?",
    rival: "consequences",
  },
  fairness: {
    question: "Should laws treat everyone by the same rules?",
    rival: "consequences",
  },
  character: {
    question: "Should laws help people become better?",
    rival: "rights",
  },
  faith: {
    question: "Should religious teaching shape what the law allows?",
    rival: "rights",
  },
};

/** The five skills the check covers, in teaching order. */
export const SKILLS = [
  "answer_the_point",
  "check_the_source",
  "find_the_missing_step",
  "facts_or_values",
  "describe_fairly",
] as const;
export type Skill = (typeof SKILLS)[number];

export const MAX_POST_CHARS = 1200;
export const MAX_NOTE_CHARS = 500;
export const MAX_STEPS = 6;

/** Words a response answers, located in the target's text. */
export const quotedWordsSchema = z.object({
  start: z.number().int().min(0),
  end: z.number().int().min(1),
  text: z.string().min(1).max(MAX_POST_CHARS),
});
export type QuotedWords = z.infer<typeof quotedWordsSchema>;

export function quoteMatches(text: string, quote: QuotedWords): boolean {
  return (
    quote.end > quote.start &&
    quote.end <= text.length &&
    text.slice(quote.start, quote.end) === quote.text
  );
}

/**
 * A source quoted inside a post: a link plus the exact words, either pasted
 * or read from a screenshot on the device and confirmed by the person.
 * Billion fetches the link, keeps a copy, and looks for the words.
 * The link is required; whether the words turn up on it never blocks a post.
 */
export const sourceQuoteInputSchema = z
  .object({
    /** Required for both ways in: Billion checks the words against this page. */
    url: z.url({ protocol: /^https?$/ }),
    text: z.string().trim().min(8).max(600),
    via: z.enum(["pasted", "screenshot"]),
    screenshotId: z.uuid().optional(),
  })
  .refine((s) => s.via === "pasted" || !!s.screenshotId, {
    message: "Words read from a screenshot need their screenshot",
  });
export type SourceQuoteInput = z.infer<typeof sourceQuoteInputSchema>;

/**
 * What Billion could establish about a quote:
 * - `checked`: the words were found on the page Billion fetched.
 * - `unchecked`: the page couldn't be checked (a paywall, a page that only
 *   loads in a browser, a video, no link); the screenshot is the evidence.
 * - `not_found`: Billion read the page and the words aren't on it.
 */
export const SOURCE_CHECKS = ["checked", "unchecked", "not_found"] as const;
export type SourceCheck = (typeof SOURCE_CHECKS)[number];

export interface SourceQuote {
  text: string;
  /** Plain label, such as "Prop 40's text, §50306(a)" or "latimes.com". */
  label: string;
  /** Null only on posts stored before a link was required. */
  url: string | null;
  check: SourceCheck;
  /**
   * When Billion read the page (ISO time), or null when it never did. Views
   * fill the post's own time in for a source with none, so a reader always
   * sees a date.
   */
  checkedAt: string | null;
  via: "pasted" | "screenshot" | "official";
  /** Billion's saved copy of the page, when it fetched one. */
  snapshotId: string | null;
  screenshotId: string | null;
}

/** The reasoning faults Billion names in a draft. */
export const FALLACIES = [
  "missing_the_point",
  "hasty_generalization",
  "ad_hominem",
  "appeal_to_motive",
  "strawman",
  "whataboutism",
  "appeal_to_popularity",
  "leap_in_logic",
  "loaded_language",
  "appeal_to_ridicule",
] as const;
export type Fallacy = (typeof FALLACIES)[number];

export interface FlagProblem {
  fallacy: Fallacy;
  words: string;
  line: string;
}

export interface PostFlag extends FlagProblem {
  reason: string;
}

export const MAX_FLAGS = 3;
export const MIN_FLAG_REASON_CHARS = 10;

export const sameProblem = (
  a: Pick<FlagProblem, "fallacy" | "words">,
  b: Pick<FlagProblem, "fallacy" | "words">,
) => a.fallacy === b.fallacy && a.words === b.words;

/**
 * A proof answers an ask about its author's own words, which the draft check
 * has no frame for, so proofs post unchecked.
 */
export const isCheckedKind = (kind: PostKind) => kind !== "proof";

export const flagAnswerSchema = z.object({
  fallacy: z.enum(FALLACIES),
  words: z.string().min(1).max(MAX_POST_CHARS),
  reason: z.string().trim().min(MIN_FLAG_REASON_CHARS).max(MAX_NOTE_CHARS),
});
export type FlagAnswer = z.infer<typeof flagAnswerSchema>;

const flagAnswers = z.array(flagAnswerSchema).max(MAX_FLAGS);

/**
 * The verdict Billion's check showed the writer, with the server's seal. A
 * post is judged by it when the server lost its own copy, so a writer is never
 * refused over a problem they weren't shown.
 */
export const shownVerdictSchema = z.object({
  problems: z
    .array(
      z.object({
        fallacy: z.enum(FALLACIES),
        words: z.string().min(1).max(MAX_POST_CHARS),
        line: z.string().max(MAX_NOTE_CHARS),
      }),
    )
    .max(MAX_FLAGS),
  seal: z.string().min(1).max(100),
});
export type ShownVerdict = z.infer<typeof shownVerdictSchema>;

const body = z.string().trim().min(2).max(MAX_POST_CHARS);

export const respondInputSchema = z.object({
  targetPostId: z.uuid(),
  /** Set when the response answers one step of an argument. */
  targetStepId: z.uuid().optional(),
  verb: z.enum([...RESPONSE_VERBS, "proof"]),
  quote: quotedWordsSchema,
  body,
  source: sourceQuoteInputSchema.optional(),
  framework: z.enum(FRAMEWORKS).optional(),
  flagAnswers: flagAnswers.optional(),
  verdict: shownVerdictSchema.optional(),
});
export type RespondInput = z.infer<typeof respondInputSchema>;

export const stepInputSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: body }),
  z.object({
    type: z.literal("debate"),
    debateId: z.uuid(),
    /** Why the other debate applies here. */
    reason: body,
  }),
]);

export const argumentInputSchema = z.object({
  debateId: z.uuid(),
  side: z.enum(SIDES).nullable(),
  body,
  steps: z.array(stepInputSchema).max(MAX_STEPS).default([]),
  source: sourceQuoteInputSchema.optional(),
  framework: z.enum(FRAMEWORKS).optional(),
  flagAnswers: flagAnswers.optional(),
  verdict: shownVerdictSchema.optional(),
});
export type ArgumentInput = z.infer<typeof argumentInputSchema>;

export const mindPartSchema = z.union([
  z.object({ type: z.literal("sentence"), index: z.number().int().min(0) }),
  z.object({ type: z.literal("source") }),
]);
export type MindPart = z.infer<typeof mindPartSchema>;

export const changeMindInputSchema = z.object({
  postId: z.uuid(),
  parts: z.array(mindPartSchema).min(1).max(12),
  note: z.string().trim().max(MAX_NOTE_CHARS).optional(),
});

/** The four review rows. `null` leaves a row unanswered. */
export const REVIEW_CHECKS = [
  "sourceSaysWhatItClaims",
  "answersThisExactStep",
  "noStepSkipped",
  "arguesTheClaim",
] as const;
export type ReviewCheck = (typeof REVIEW_CHECKS)[number];
export const reviewInputSchema = z.object({
  postId: z.uuid(),
  checks: z
    .record(z.enum(REVIEW_CHECKS), z.boolean().nullable())
    .refine((c) => Object.values(c).some((v) => v !== null), {
      message: "Answer at least one row",
    }),
});

/**
 * Splits a post body into the sentences a reader can tap as "the part that
 * changed my mind". Deterministic, so stored indexes stay valid.
 */
export function splitSentences(text: string): string[] {
  // A sentence ends at a stop followed by a space and something other than a
  // digit, so "Prop. 43" and "$1.7 billion" stay whole.
  const sentences: string[] = [];
  let start = 0;
  for (const stop of text.matchAll(/[.!?]+["'”’)]*(?=\s+(?!\d)|$)/g)) {
    const end = stop.index + stop[0].length;
    sentences.push(text.slice(start, end).trim());
    start = end;
  }
  sentences.push(text.slice(start).trim());
  return sentences.filter(Boolean);
}

/* Karma: internet points to show off. It never weights a vote and never
 * orders anything. Every rule counts a person once per author per debate, so
 * friends and throwaway accounts can't farm it. */

export const KARMA_POINTS = {
  /** Someone who passed the check changed their mind because of your post. */
  mindChangedByChecked: 10,
  /** Someone who hasn't passed yet: counts, for fewer points. */
  mindChangedByUnchecked: 3,
  /** You changed your own mind. */
  ownMindChanged: 5,
  /** Someone who had challenged your post says it's well argued. */
  wellArgued: 5,
  /** You answered a request with a reply. A concession counts as a mind change instead. */
  answeredObligation: 1,
} as const;

export type KarmaFact =
  | {
      type: "mind_changed";
      changerId: string;
      authorId: string;
      debateId: string;
      changerChecked: boolean;
    }
  | { type: "own_mind_changed"; userId: string; debateId: string }
  | {
      type: "well_argued";
      reviewerId: string;
      authorId: string;
      debateId: string;
    }
  | {
      type: "answered";
      askerId: string;
      authorId: string;
      debateId: string;
    };

export interface KarmaTotals {
  total: number;
  mindsChanged: number;
  ownMindChanges: number;
  wellArgued: number;
  answered: number;
}

export function computeKarma(
  userId: string,
  facts: readonly KarmaFact[],
): KarmaTotals {
  const seen = new Set<string>();
  const once = (key: string) => (seen.has(key) ? false : (seen.add(key), true));
  const totals: KarmaTotals = {
    total: 0,
    mindsChanged: 0,
    ownMindChanges: 0,
    wellArgued: 0,
    answered: 0,
  };
  // A checked mind change outranks an unchecked one from the same person.
  const ordered = [...facts].sort(
    (a, b) =>
      Number(b.type === "mind_changed" && b.changerChecked) -
      Number(a.type === "mind_changed" && a.changerChecked),
  );
  for (const fact of ordered) {
    switch (fact.type) {
      case "mind_changed":
        if (fact.authorId !== userId || fact.changerId === userId) break;
        if (!once(`m:${fact.changerId}:${fact.debateId}`)) break;
        totals.mindsChanged += 1;
        totals.total += fact.changerChecked
          ? KARMA_POINTS.mindChangedByChecked
          : KARMA_POINTS.mindChangedByUnchecked;
        break;
      case "own_mind_changed":
        if (fact.userId !== userId || !once(`o:${fact.debateId}`)) break;
        totals.ownMindChanges += 1;
        totals.total += KARMA_POINTS.ownMindChanged;
        break;
      case "well_argued":
        if (fact.authorId !== userId || fact.reviewerId === userId) break;
        if (!once(`w:${fact.reviewerId}:${fact.debateId}`)) break;
        totals.wellArgued += 1;
        totals.total += KARMA_POINTS.wellArgued;
        break;
      case "answered":
        if (fact.authorId !== userId || fact.askerId === userId) break;
        if (!once(`a:${fact.askerId}:${fact.debateId}`)) break;
        totals.answered += 1;
        totals.total += KARMA_POINTS.answeredObligation;
        break;
    }
  }
  return totals;
}

/** The characters a reader can choose as their picture. Only the name is kept. */
export const DEBATE_MASCOTS = [
  "drop",
  "clover",
  "moon",
  "cloud",
  "peak",
  "gem",
  "sprout",
  "comet",
  "heart",
  "cube",
  "ears",
  "bean",
] as const;
export const DebateMascotSchema = z.enum(DEBATE_MASCOTS);
export type DebateMascot = z.infer<typeof DebateMascotSchema>;

/** Public profile choices: everything starts hidden. */
export const PROFILE_STATS = [
  "karma",
  "mindsChanged",
  "ownMindChanges",
  "wellArgued",
  "frameworks",
] as const;
export type ProfileStat = (typeof PROFILE_STATS)[number];
export const HIDDEN_PROFILE_STATS = Object.fromEntries(
  PROFILE_STATS.map((s) => [s, false]),
) as Record<ProfileStat, boolean>;
export const profileSettingsInputSchema = z.object(
  Object.fromEntries(PROFILE_STATS.map((s) => [s, z.boolean()])) as Record<
    ProfileStat,
    z.ZodBoolean
  >,
);

/**
 * The skills a profile shows as passed. A finished check shows all five to
 * everyone; progress before that is shown only to the person themselves.
 */
export function profileSkills(person: {
  checkPassed: boolean;
  isYou: boolean;
  passed: readonly Skill[];
}): Skill[] {
  if (person.checkPassed) return [...SKILLS];
  if (!person.isYou) return [];
  return SKILLS.filter((skill) => person.passed.includes(skill));
}

export const SIGN_UP_NAME_MAX = 50;

/**
 * The name someone gives when they make an account with only a passkey.
 * Debates show it through `publicName`.
 */
export const signUpName = z
  .string()
  .trim()
  .min(1)
  .max(SIGN_UP_NAME_MAX)
  .regex(/^[^\p{Cc}]+$/u);

/** "Priya Sharma" → "Priya S.": a public name that isn't a full name. */
export function publicName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  if (!first) return "Someone";
  return last ? `${first} ${last[0]?.toUpperCase()}.` : first;
}
