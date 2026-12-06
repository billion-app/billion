import type { RankingDefinition } from "@acme/api/rankings";

import type { ContentListItem } from "~/lib/content-card";
import { toCardItem } from "~/lib/content-card";
import { ResultCard } from "../../browse/_components/result-card";

/** Rank numerals and the chrome the ranking pages share. */

const NUMERAL =
  "font-display text-quiet w-9 shrink-0 text-right text-[40px] leading-none font-bold tracking-[-0.04em] tabular-nums md:w-14 md:text-[52px]";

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

export function RankedRow({
  rank,
  item,
}: {
  rank: number;
  item: ContentListItem;
}) {
  return (
    <li className="border-rule flex items-start gap-3 border-b md:gap-5">
      <RankNumeral rank={rank} className="pt-[18px]" />
      <div className="min-w-0 flex-1">
        <ResultCard item={toCardItem(item)} />
      </div>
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
