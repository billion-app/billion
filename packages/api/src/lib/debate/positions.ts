import type { PostKind } from "@acme/validators";

import type { AdvisoryModel } from "./ai";

/** Something the reader stands behind in one debate: a post they agreed with or one they wrote. */
export interface Held {
  postId: string;
  kind: PostKind;
  name: string;
  body: string;
  /** The words it answers, when it is a reply. */
  quote: string | null;
  how: "agreed" | "posted";
}

/** Two things the reader stands behind that can't both be true. Shown to them alone. */
export interface Clash {
  key: string;
  item: Held;
  other: Held;
  /** Why both can't be true, in plain words. */
  line: string;
}

/** The most other items one check reads; the newest are kept. */
export const CLASH_MAX_OTHERS = 30;

/**
 * Whether `postId`, just agreed with or posted, can't be true alongside
 * anything else the reader holds in that debate, linked or not. One model call
 * per new item, so the cost grows with the reader's items, not their pairs.
 * `held` is newest first.
 */
export async function findClash(
  postId: string,
  held: readonly Held[],
  question: string,
  advisory: AdvisoryModel,
): Promise<Clash | null> {
  const item = held.find((h) => h.postId === postId);
  if (!item) return null;
  const others = held
    .filter((h) => h.postId !== postId)
    .slice(0, CLASH_MAX_OTHERS);
  if (!others.length) return null;
  const text = (h: Held) => ({
    kind: h.kind,
    writtenBy: h.how === "posted" ? "the reader" : h.name,
    body: h.body,
    quote: h.quote,
  });
  const found = await advisory.contradiction({
    question,
    item: text(item),
    others: others.map(text),
  });
  const other = found ? others[found.index] : undefined;
  if (!found || !other) return null;
  return {
    key: [item.postId, other.postId].sort().join(":"),
    item,
    other,
    line: found.line,
  };
}
