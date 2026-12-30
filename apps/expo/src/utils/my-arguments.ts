export type Touch =
  | "opened"
  | "agreed"
  | "disagreed"
  | "replied"
  | "posted"
  | "flipped";

export interface MyArgument {
  postId: string;
  how: Touch;
  at: number;
}

const KEEP = 60;

/**
 * Moves an argument to the top. Opening it again doesn't forget that the
 * reader once did more than look.
 */
export function touched(
  list: readonly MyArgument[],
  next: MyArgument,
): MyArgument[] {
  const before = list.find((entry) => entry.postId === next.postId);
  const how = next.how === "opened" && before ? before.how : next.how;
  return [
    { ...next, how },
    ...list.filter((entry) => entry.postId !== next.postId),
  ].slice(0, KEEP);
}
