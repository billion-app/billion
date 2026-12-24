/**
 * What a shared debate's page and link preview show, chosen from the debate
 * view. Pure, so the rules are tested: both sides together or neither, the
 * same length budget for each, and people's argument counts per side that
 * rank nothing.
 */
import type { RouterOutputs } from "@acme/api";

export type SharedDebate = RouterOutputs["debate"]["get"];
export type Side = "yes" | "no";

export const SIDES: readonly Side[] = ["yes", "no"];

/** The same blue and pink the app uses, and only ever for Yes and No. */
export const SIDE_COLOR: Record<Side, string> = {
  yes: "#0A84FF",
  no: "#FF4FA0",
};

export interface OfficialSide {
  postId: string;
  side: Side;
  name: string;
  quote: string;
  via: string;
  url: string;
  responseCount: number;
}

export interface DebatePage {
  id: string;
  question: string;
  measure: { number: string; title: string | null } | null;
  /** Null unless both sides have an official argument. */
  sides: Record<Side, OfficialSide> | null;
  /** Arguments posted by people, per side; shown for both sides, never ranked. */
  peopleArguments: Record<Side, number>;
  /** Distinct official sources, in Yes-then-No order. */
  sources: { via: string; url: string }[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function debateIdFromSegment(segment: string): string | null {
  return UUID.test(segment) ? segment.toLowerCase() : null;
}

/** Shortens to a word boundary with an ellipsis; quotes inside become single. */
export function clampQuote(text: string, max: number): string {
  let plain = text.replace(/\s+/g, " ").trim();
  if (/^["“]/.test(plain) && /["”]$/.test(plain))
    plain = plain.slice(1, -1).trim();
  plain = plain.replace(/“/g, "‘").replace(/”/g, "’");
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.–—-]+$/, "")}…`;
}

export function debatePage(view: SharedDebate, quoteChars: number): DebatePage {
  const official = (side: Side): OfficialSide | null => {
    const card = view.arguments.find(
      (a) => a.side === side && !a.removed && a.author.kind === "official",
    );
    if (card?.author.kind !== "official") return null;
    return {
      postId: card.id,
      side,
      name: card.author.name,
      quote: clampQuote(card.body, quoteChars),
      via: card.author.via,
      url: card.author.url,
      responseCount: card.responseCount,
    };
  };
  const yes = official("yes");
  const no = official("no");
  const sides = yes && no ? { yes, no } : null;

  const peopleArguments = { yes: 0, no: 0 };
  for (const card of view.arguments)
    if (card.author.kind === "person" && !card.removed && card.side)
      peopleArguments[card.side] += 1;

  const sources: DebatePage["sources"] = [];
  for (const side of sides ? [sides.yes, sides.no] : [])
    if (!sources.some((s) => s.url === side.url))
      sources.push({ via: side.via, url: side.url });

  return {
    id: view.id,
    question: view.question,
    measure: view.measure
      ? {
          number: view.measure.number,
          title: measureTitle(view.measure),
        }
      : null,
    sides,
    peopleArguments,
    sources,
  };
}

/**
 * The argument a challenge link names, or null when this debate has no such
 * argument to show (a bad id, or one removed or held since it was sent).
 */
export function challengedArgument(
  view: SharedDebate,
  postId: string | undefined,
  quoteChars: number,
): { postId: string; name: string; quote: string } | null {
  const card = view.arguments.find(
    (a) => a.id === postId?.toLowerCase() && !a.removed,
  );
  const author = card?.author;
  if (!author || author.kind === "deleted" || author.kind === "blocked")
    return null;
  return {
    postId: card.id,
    name: author.kind === "billion" ? "Billion" : author.name,
    quote: clampQuote(card.body, quoteChars),
  };
}

/** The app's routes for a debate and for one argument's replies. */
export const appLink = {
  debate: (id: string) => `billion://debate/${id}`,
  argument: (postId: string) => `billion://debate/post/${postId}`,
};

/**
 * The sentence-case title, not the capitalised ballot label. Without the
 * guide the API falls back to "Proposition 40", which only repeats the number.
 */
function measureTitle(measure: {
  number: string;
  title: string;
  displayTitle: string | null;
}): string | null {
  const title = measure.displayTitle ?? measure.title;
  return title === `Proposition ${measure.number}` ? null : title;
}
