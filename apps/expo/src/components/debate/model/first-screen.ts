/**
 * What a debate's first screen shows (#455 P7). When the official voter guide
 * gives one side more arguments than the other, the list leads with one from
 * each side and folds the rest behind one neutral row, so the side with more
 * official text doesn't fill the screen. People's arguments always show.
 */
import type { Side } from "@acme/validators";

interface ArgumentLike {
  side: Side | null;
  author: { kind: string };
}

export interface FirstScreen<T> {
  /** One official argument per side, in the server's alternating order. */
  lead: T[];
  /** The remaining official arguments, shown only when the reader asks. */
  folded: T[];
  people: T[];
}

export function firstScreen<T extends ArgumentLike>(
  args: readonly T[],
): FirstScreen<T> {
  const official = args.filter((a) => a.author.kind === "official");
  const people = args.filter((a) => a.author.kind !== "official");
  const count = (side: Side) => official.filter((a) => a.side === side).length;
  if (count("yes") === count("no"))
    return { lead: official, folded: [], people };
  const leading = new Set<Side | null>();
  const lead: T[] = [];
  const folded: T[] = [];
  for (const a of official) {
    if (leading.has(a.side)) folded.push(a);
    else {
      leading.add(a.side);
      lead.push(a);
    }
  }
  return { lead, folded, people };
}

export type FirstScreenRow<T> =
  | { kind: "card"; card: T; unfolded: boolean }
  | { kind: "fold"; count: number; open: boolean };

/**
 * The question screen's list: lead arguments, the fold (its folded arguments
 * and a "Show less" after them once open), then people's arguments.
 */
export function firstScreenRows<T extends ArgumentLike>(
  args: readonly T[],
  open: boolean,
): FirstScreenRow<T>[] {
  const { lead, folded, people } = firstScreen(args);
  const card = (unfolded: boolean) => (c: T) =>
    ({ kind: "card", card: c, unfolded }) as const;
  const fold = { kind: "fold", count: folded.length, open } as const;
  const foldRows = !folded.length
    ? []
    : open
      ? [...folded.map(card(true)), fold]
      : [fold];
  return [...lead.map(card(false)), ...foldRows, ...people.map(card(false))];
}
