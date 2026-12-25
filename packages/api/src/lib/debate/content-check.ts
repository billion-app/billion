/**
 * The automated check every public post passes before it is written.
 *
 * It looks only at structure and safety, never at whether a claim is true or
 * which side it takes (docs/trillion-design.md#moderation-after-the-prototype).
 * A failure goes back to the writer as a rule code the composer explains, so
 * nothing is published and quietly hidden later.
 *
 * The same check reruns on reported posts, so a moderator sees what it would
 * say about words that were posted before a rule existed.
 */
import {
  DataSet,
  englishDataset,
  englishRecommendedTransformers,
  RegExpMatcher,
} from "obscenity";

import type { DebateErrorCode } from "./rules";
import { hasPrivateInfo } from "./rules";
import { plainTyping } from "./typing";

/**
 * Words people use to argue about real policy (sex education, rape kits,
 * historical documents) and mild swearing stay allowed. What remains is
 * slurs and sexual insults aimed at people.
 */
const ALLOWED_WORDS = new Set([
  "anal",
  "anus",
  "arse",
  "ass",
  "bastard",
  "bestiality",
  "bollocks",
  "boob",
  "ejaculate",
  "fuck",
  "hooker",
  "incest",
  "masturbate",
  "negro",
  "orgasm",
  "penis",
  "piss",
  "porn",
  "rape",
  "semen",
  "sex",
  "shit",
  "tit",
  "turd",
  "vagina",
]);

const slurs = new RegExpMatcher({
  ...new DataSet<{ originalWord: string }>()
    .addAll(englishDataset)
    .removePhrasesIf((phrase) =>
      ALLOWED_WORDS.has(phrase.metadata?.originalWord ?? ""),
    )
    .build(),
  ...englishRecommendedTransformers,
});

/** Telling someone to harm themselves, or saying you will harm them. */
const THREAT =
  /\b(?:kill\s+your\s*self|kys|go\s+die|hope\s+you\s+(?:die|get\s+(?:hurt|killed|raped))|i(?:'ll|\s+will|\s+am\s+going\s+to|'m\s+going\s+to|'m\s+gonna)\s+(?:kill|hurt|find|shoot|stab)\s+you)\b/i;

const NAMES = "idiots?|morons?|imbeciles?|dumbass(?:es)?|losers?|scum";
const BEFORE_NAME =
  "(?:(?:a|an|such|just|really|so|all|the|total|complete|absolute|utter|fucking|damn|dumb|stupid|ignorant|pathetic)\\s+)";

/**
 * Calling the reader a name. Billion's check flags insults of every kind, but
 * it can be slow or down; the plainest ones are refused without it. Only words
 * said to "you" count, so "that is a stupid rule" stays allowed.
 */
const INSULT = new RegExp(
  `\\b(?:you\\s+are|you'?re|ur)\\s+${BEFORE_NAME}{0,4}(?:${NAMES}|stupid|dumb)\\b|\\byou\\s+(?!an?\\s)${BEFORE_NAME}{0,3}(?:${NAMES})\\b`,
  "i",
);

const LINK = /\bhttps?:\/\/|\bwww\.[\w-]+\.\w/gi;

/** More links than this in one post reads as advertising, not an argument. */
export const MAX_LINKS = 2;

/** True when the text holds a slur, a threat of harm or an insult to the reader. */
export function isAbusive(typed: string): boolean {
  const text = plainTyping(typed);
  return THREAT.test(text) || INSULT.test(text) || slurs.hasMatch(text);
}

const normalize = (text: string) =>
  text.toLowerCase().replace(/\s+/g, " ").trim();

export type ContentProblem = Extract<
  DebateErrorCode,
  "PRIVATE_INFO" | "ABUSIVE" | "TOO_MANY_LINKS" | "REPEATED"
>;

/**
 * The first rule the texts of one post break, or null when they pass.
 * `recentBodies` are the writer's own posts from the last day in the same
 * place: posting the same words there again is how a flood looks, and an
 * argument is never improved by repeating it.
 */
export function contentProblem(
  texts: string[],
  recentBodies: string[] = [],
): ContentProblem | null {
  if (texts.some(hasPrivateInfo)) return "PRIVATE_INFO";
  if (texts.some(isAbusive)) return "ABUSIVE";
  const links = texts.reduce(
    (n, text) => n + (text.match(LINK)?.length ?? 0),
    0,
  );
  if (links > MAX_LINKS) return "TOO_MANY_LINKS";
  const body = texts[0];
  if (body !== undefined) {
    const mine = new Set(recentBodies.map(normalize));
    if (mine.has(normalize(body))) return "REPEATED";
  }
  return null;
}

/** What the check says about words already posted, for the moderator. */
export function recheck(body: string): ContentProblem | null {
  return contentProblem([body]);
}
