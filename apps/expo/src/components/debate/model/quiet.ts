/**
 * What sits under a post, merged so a post never carries more than two quiet
 * lines, and how a thread sets apart the replies its reader owes an answer.
 */
import type { ThreadRow } from "./thread";

export interface SignalParts {
  mindChanges: number;
  wellArguedYes: number;
}

/** The parts of the signal line worth showing: a part at zero is left out. */
export function shownSignals(signals: {
  mindChanges: number;
  wellArgued: { yes: number };
}): SignalParts | null {
  const parts = {
    mindChanges: signals.mindChanges,
    wellArguedYes: signals.wellArgued.yes,
  };
  return parts.mindChanges || parts.wellArguedYes ? parts : null;
}

export type ThreadItem<T> =
  | { type: "waiting"; count: number }
  /** Ends the owed group: the replies below are ones you don't owe. */
  | { type: "others" }
  | { type: "row"; row: ThreadRow<T> };

interface Answerable {
  id: string;
  author: { kind: string; name?: string };
  target: { postId: string; name: string; isRoot: boolean };
}

/**
 * The replies the reader owes an answer come first under one "Waiting on you"
 * header, each shown at the top level. A reply that answered one of them
 * names who it answers, since it no longer sits beneath it.
 */
export function threadItems<T extends Answerable>(
  rows: readonly ThreadRow<T>[],
  isOwed: (reply: T) => boolean,
): ThreadItem<T>[] {
  const owed = rows.filter((row) => isOwed(row.reply));
  if (!owed.length) return rows.map((row) => ({ type: "row", row }));
  const floated = new Map(owed.map((row) => [row.reply.id, row.reply]));
  const top: ThreadItem<T>[] = owed.map((row) => ({
    type: "row",
    row: {
      reply: row.reply,
      depth: 0,
      answers: row.reply.target.isRoot ? null : row.reply.target.name || null,
    },
  }));
  const rest: ThreadItem<T>[] = rows
    .filter((row) => !floated.has(row.reply.id))
    .map((row) => {
      const parent = floated.get(row.reply.target.postId);
      return {
        type: "row",
        row: parent
          ? { ...row, answers: parent.author.name ?? row.answers }
          : row,
      };
    });
  return [
    { type: "waiting", count: owed.length },
    ...top,
    ...(rest.length ? [{ type: "others" } as const] : []),
    ...rest,
  ];
}
