import Link from "next/link";

import type { RankingDefinition } from "@acme/api/rankings";

import type { ContentListItem } from "~/lib/content-card";
import { relativeActivity, toCardItem } from "~/lib/content-card";

export const GOLD = "text-[#ffd60a]";
export const SOFT = "text-[#a1a1a1]";
export const RULE = "border-white/[0.12]";

export function RankNumeral({ rank }: { rank: number }) {
  return (
    <span
      aria-label={`Rank ${rank}`}
      className={`${GOLD} w-9 shrink-0 text-right text-[34px] leading-none font-extrabold tracking-[-0.05em] tabular-nums md:w-16 md:text-[56px]`}
    >
      {rank}
    </span>
  );
}

/**
 * A bill in a ranking, built to be skimmed. Official titles run to hundreds of
 * words, so the headline is the bill's plain-language one-liner and the
 * official title stays beneath it, labelled, as the source text.
 */
export function RankedBill({ item }: { item: ContentListItem }) {
  const card = toCardItem(item);
  const meta = [card.tag, card.status, relativeActivity(card.activityAt)]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="group relative min-w-0 flex-1 py-5">
      <p
        className={`${SOFT} truncate text-[12px] font-semibold tracking-[0.06em] uppercase`}
      >
        {meta}
      </p>
      <h3 className="mt-[6px] text-[20px] leading-[25px] font-bold tracking-[-0.025em] text-white transition-colors group-hover:text-[#ffd60a] md:text-[25px] md:leading-[31px]">
        <Link
          href={`/read/${card.id}`}
          className="text-inherit no-underline after:absolute after:inset-0 after:content-['']"
        >
          {card.gist ?? card.title}
        </Link>
      </h3>
      {card.gist ? (
        <p className="mt-[6px] line-clamp-1 text-[13px] leading-[18px] text-white/45">
          Official title: {card.title}
        </p>
      ) : null}
    </article>
  );
}

export function RankedRow({
  rank,
  item,
}: {
  rank: number;
  item: ContentListItem;
}) {
  return (
    <li className={`${RULE} flex items-start gap-4 border-b md:gap-6`}>
      <span className="pt-[38px] md:pt-[32px]">
        <RankNumeral rank={rank} />
      </span>
      <RankedBill item={item} />
    </li>
  );
}

/** A title ending in the gold full stop the home page's headline uses. */
export function Headline({ children }: { children: string }) {
  return (
    <h1 className="mt-4 text-[46px] leading-[0.98] font-extrabold tracking-[-0.055em] text-balance md:text-[88px]">
      {children}
      <span className={GOLD}>.</span>
    </h1>
  );
}

export function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <p className={`${GOLD} text-[13px] font-bold tracking-[0.12em] uppercase`}>
      {children}
    </p>
  );
}

export function RankingHeader({
  definition,
  updatedAt,
}: {
  definition: Pick<RankingDefinition, "title" | "dek">;
  updatedAt: Date | null;
}) {
  return (
    <header className="mb-10 md:mb-14">
      <Kicker>
        <Link href="/rankings" className="text-inherit no-underline">
          Rankings
        </Link>
      </Kicker>
      <Headline>{definition.title}</Headline>
      <p
        className={`${SOFT} mt-5 max-w-xl text-[17px] leading-[25px] md:text-[20px] md:leading-[29px]`}
      >
        {definition.dek}
      </p>
      {updatedAt ? (
        <p className={`${SOFT} mt-4 text-[13px] font-medium`}>
          Updated {formatUpdated(updatedAt)}
        </p>
      ) : null}
    </header>
  );
}

export function MethodNote({ method }: { method: string }) {
  return (
    <aside className={`${RULE} mt-14 border-t pt-5`}>
      <Kicker>Method</Kicker>
      <p className={`${SOFT} mt-2 max-w-2xl text-[14px] leading-[21px]`}>
        {method}
      </p>
    </aside>
  );
}

/** UTC so the cached render and every reader see the same day. */
function formatUpdated(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
