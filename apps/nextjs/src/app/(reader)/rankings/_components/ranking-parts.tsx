import Link from "next/link";

import type { RankingDefinition } from "@acme/api/rankings";

import type { ContentListItem } from "~/lib/content-card";
import { relativeActivity, toCardItem } from "~/lib/content-card";
import { SaveButton } from "../../_components/save-button";

/** Rank numerals and the chrome the ranking pages share. */

const NUMERAL =
  "font-display text-quiet w-7 shrink-0 text-right text-[26px] leading-none font-bold tracking-[-0.04em] tabular-nums md:w-12 md:text-[44px]";

export function RankNumeral({
  rank,
  className = "",
}: {
  rank: number;
  className?: string;
}) {
  return (
    <span aria-label={`Rank ${rank}`} className={`${NUMERAL} ${className}`}>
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
  const headline = card.gist ?? card.title;
  const meta = [card.tag, card.status, relativeActivity(card.activityAt)]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="group relative min-w-0 flex-1 py-4">
      <div className="flex items-start gap-3">
        <p className="text-quiet min-w-0 flex-1 truncate font-sans text-[11px] font-bold tracking-[0.08em] uppercase">
          {meta}
        </p>
        <SaveButton
          id={card.id}
          type={card.type}
          title={headline}
          className="relative z-10 -mt-1 shrink-0"
        />
      </div>
      <h3 className="font-display text-ink-night mt-1 text-[19px] leading-[24px] font-bold tracking-[-0.015em] group-hover:underline group-hover:decoration-[rgba(247,244,238,0.35)] group-hover:underline-offset-4 md:text-[22px] md:leading-[28px]">
        <Link
          href={`/read/${card.id}`}
          className="text-inherit no-underline after:absolute after:inset-0 after:content-['']"
        >
          {headline}
        </Link>
      </h3>
      {card.gist ? (
        <p className="text-quiet mt-1 line-clamp-1 font-sans text-[12px] leading-4">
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
    <li className="border-rule flex items-start gap-3 border-b md:gap-5">
      <RankNumeral rank={rank} className="pt-[34px] md:pt-[30px]" />
      <RankedBill item={item} />
    </li>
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
    <header className="mb-6">
      <p className="text-spark text-xs font-bold tracking-widest uppercase">
        Rankings
      </p>
      <h1 className="font-display mt-3 text-4xl leading-tight font-bold tracking-[-0.02em]">
        {definition.title}
      </h1>
      <p className="text-quiet mt-3 max-w-xl font-sans text-[16px] leading-6">
        {definition.dek}
      </p>
      {updatedAt ? (
        <p className="text-quiet mt-3 font-sans text-[12px] font-medium">
          Updated {formatUpdated(updatedAt)}
        </p>
      ) : null}
    </header>
  );
}

export function MethodNote({ method }: { method: string }) {
  return (
    <aside className="border-rule mt-10 border-t pt-4">
      <h2 className="text-quiet font-sans text-[11px] font-bold tracking-[0.15em] uppercase">
        Method
      </h2>
      <p className="text-quiet mt-2 max-w-2xl font-sans text-[13px] leading-5">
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
