/**
 * What each story card says, chosen from API data. The rules the cards must
 * keep: both sides or neither, equal length budgets, and only your own mind
 * change.
 */
import type { PuzzleOutcome } from "@acme/validators";

import type { RouterOutputs } from "~/utils/api";

type DebateView = RouterOutputs["debate"]["get"];
type ThreadView = RouterOutputs["debate"]["thread"];
type WhyView = RouterOutputs["debate"]["why"];
type PuzzleView = RouterOutputs["puzzle"]["today"];

export const QUOTE_CHARS = 150;
/**
 * Both sides get the same budget, so neither quote looks weightier. It fits
 * the question card's five lines, so the cut here, at a word, comes before
 * the native line clamp, which cuts mid-word.
 */
export const SIDE_QUOTE_CHARS = 105;
const CITATION_CHARS = 110;

export interface MeasureLine {
  number: string;
  title: string | null;
}

export interface SideQuote {
  postId: string;
  quote: string;
  via: string;
  url: string;
}

export interface QuestionCard {
  kind: "question";
  debateId: string;
  question: string;
  measure: MeasureLine | null;
  /** Null unless both sides have an official quote: one side never travels alone. */
  sides: { yes: SideQuote; no: SideQuote } | null;
}

export interface MindCard {
  kind: "mind";
  debateId: string;
  /** The sharer's own public name, such as "Alex M.". */
  name: string;
  question: string;
  measure: MeasureLine | null;
  read: string;
  /** Where the words came from; `text` is null when `read` is the source itself. */
  citation: { label: string; text: string | null } | null;
}

export interface PuzzleCard {
  kind: "puzzle";
  date: string;
  number: number;
  /** Consecutive solved days ending with this one. */
  streak: number;
  tries: number;
  given: string;
  conclusion: string;
  outcome: PuzzleOutcome;
}

export type StoryCard = QuestionCard | MindCard | PuzzleCard;

/**
 * Shortens to a word boundary with an ellipsis. The card draws the outer
 * quote marks, so a pair the text brought along is removed, and quotes inside
 * become single quotes, as they would inside a quotation.
 */
export function clampQuote(text: string, max: number = QUOTE_CHARS): string {
  let plain = text.replace(/\s+/g, " ").trim();
  if (/^["“]/.test(plain) && /["”]$/.test(plain))
    plain = plain.slice(1, -1).trim();
  return clampAtWord(plain.replace(/“/g, "‘").replace(/”/g, "’"), max);
}

/** Shortens to a word boundary with an ellipsis, so a line never ends mid-word. */
export function clampAtWord(text: string, max: number): string {
  const plain = text.replace(/\s+/g, " ").trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.–—·-]+$/, "")}…`;
}

/** About two lines of the card's header beside the wordmark. */
export const KICKER_CHARS = 64;

function measureLine(measure: DebateView["measure"]): MeasureLine | null {
  if (!measure) return null;
  // Without the guide the API falls back to "Proposition 40", which would
  // only repeat the number.
  // The ballot title is in capitals; the display title reads as a sentence.
  const title = measure.displayTitle ?? measure.title;
  const fallback = title === `Proposition ${measure.number}`;
  return { number: measure.number, title: fallback ? null : title };
}

export function questionCard(view: DebateView): QuestionCard {
  const official = (side: "yes" | "no"): SideQuote | null => {
    const card = view.arguments.find(
      (a) => a.side === side && !a.removed && a.author.kind === "official",
    );
    if (card?.author.kind !== "official") return null;
    return {
      postId: card.id,
      quote: clampQuote(card.body, SIDE_QUOTE_CHARS),
      via: card.author.via,
      url: card.author.url,
    };
  };
  const yes = official("yes");
  const no = official("no");
  return {
    kind: "question",
    debateId: view.id,
    question: view.question,
    measure: measureLine(view.measure),
    sides: yes && no ? { yes, no } : null,
  };
}

/**
 * The viewer's own mind change on a post, or null. The server marks which
 * mind change is the viewer's, so no one can share someone else's.
 */
export function mindCard(thread: ThreadView, why: WhyView): MindCard | null {
  const mine = why.mindChanges.find(
    (m) => m.author.kind === "person" && m.author.isYou,
  );
  if (mine?.author.kind !== "person") return null;
  const sentences = mine.parts
    .filter((part) => part.type === "sentence")
    .map((part) => part.text)
    .filter(Boolean);
  const source = thread.post.source;
  const choseSource = mine.parts.some((part) => part.type === "source");
  const sourceChosen = choseSource && source ? source : null;
  let read = "";
  let citation: MindCard["citation"] = null;
  if (sentences.length > 0) {
    read = clampQuote(sentences.join(" "));
    citation = sourceChosen && {
      label: sourceChosen.label,
      text: clampQuote(sourceChosen.text, CITATION_CHARS),
    };
  } else if (sourceChosen) {
    read = clampQuote(sourceChosen.text);
    citation = { label: sourceChosen.label, text: null };
  }
  if (!read) return null;
  return {
    kind: "mind",
    debateId: thread.debate.id,
    name: mine.author.name,
    question: thread.debate.question,
    measure: measureLine(thread.debate.measure),
    read,
    citation,
  };
}

export function puzzleCard(
  puzzle: PuzzleView,
  outcome: PuzzleOutcome,
  streak: number,
): PuzzleCard {
  return {
    kind: "puzzle",
    date: puzzle.date,
    number: puzzle.number,
    streak,
    tries: puzzle.tries,
    given: puzzle.given,
    conclusion: puzzle.conclusion,
    outcome,
  };
}
