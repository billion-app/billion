import Link from "next/link";

import type { RankingDefinition } from "@acme/api/rankings";
import { billProgressFromStatus } from "@acme/validators/bill-progress";

import type { ContentListItem } from "~/lib/content-card";
import { relativeActivity, safeImageSrc, toCardItem } from "~/lib/content-card";
import { Figures, MarkedPhrases } from "./highlight";
import { LawRing } from "./law-ring";

export type RankedItem = ContentListItem & { keyLine?: string };

/** Flags copied from the phone's assets (see public/flags/CREDITS.md). */
const FLAGS = new Set(["federal", "ca", "ma", "nc", "tx"]);

function flagFor(jurisdiction: string | undefined) {
  const key = jurisdiction ?? "federal";
  return FLAGS.has(key) ? `/flags/${key}.svg` : undefined;
}

export const GOLD = "text-[#ffd60a]";
export const SOFT = "text-[#a1a1a1]";
export const RULE = "border-white/[0.12]";

export function RankNumeral({ rank }: { rank: number }) {
  return (
    <span
      aria-label={`Rank ${rank}`}
      className={`${GOLD} w-7 shrink-0 text-right text-[30px] leading-none font-extrabold tracking-[-0.05em] tabular-nums md:w-16 md:text-[56px]`}
    >
      {rank}
    </span>
  );
}

/**
 * A bill in a ranking, built to be skimmed. The headline is the bill's
 * plain-language one-liner with its figures in gold, then the brief's marked
 * sentence, then the official title as the source text. The ring shows how
 * close the bill is to law, around its picture when it has one.
 */
export function RankedBill({ item }: { item: RankedItem }) {
  const card = toCardItem(item);
  const meta = [card.tag, card.status, relativeActivity(card.activityAt)]
    .filter(Boolean)
    .join(" · ");
  const progress = billProgressFromStatus(card.status, item.jurisdiction);

  return (
    <article className="group relative flex min-w-0 flex-1 items-start gap-4 py-5 md:gap-6">
      <div className="min-w-0 flex-1">
        <p
          className={`${SOFT} truncate text-[12px] font-semibold tracking-[0.06em] uppercase`}
        >
          {meta}
        </p>
        <h3 className="mt-[6px] text-[20px] leading-[25px] font-bold tracking-[-0.025em] text-white md:text-[25px] md:leading-[31px]">
          <Link
            href={`/read/${card.id}`}
            className="text-inherit no-underline decoration-[#ffd60a] decoration-2 underline-offset-4 group-hover:underline after:absolute after:inset-0 after:content-['']"
          >
            <Figures text={card.gist ?? card.title} />
          </Link>
        </h3>
        {item.keyLine ? (
          <p
            className={`${SOFT} mt-2 line-clamp-3 text-[15px] leading-[22px] md:text-[16px] md:leading-[24px]`}
          >
            <MarkedPhrases text={item.keyLine} />
          </p>
        ) : null}
        {card.gist ? (
          <p className="mt-2 line-clamp-1 text-[12px] leading-[17px] text-white/40">
            Official title: {card.title}
          </p>
        ) : null}
      </div>
      <LawRing
        progress={progress}
        status={card.status}
        image={safeImageSrc(card.imageUri) ?? flagFor(item.jurisdiction)}
        fallback={item.jurisdictionCode ?? "US"}
        className="mt-6 h-[64px] w-[64px] md:mt-5 md:h-[96px] md:w-[96px]"
      />
    </article>
  );
}

export function RankedRow({ rank, item }: { rank: number; item: RankedItem }) {
  return (
    <li className={`${RULE} flex items-start gap-3 border-b md:gap-6`}>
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
