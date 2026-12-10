import type { Metadata } from "next";
import Link from "next/link";

import { RANKING_SLUGS, RANKINGS } from "@acme/api/rankings";

import {
  GOLD,
  Headline,
  Kicker,
  RULE,
  SOFT,
} from "./_components/ranking-parts";

export const revalidate = 3600;

const description =
  "Bills ranked on a published method: what is moving, what is most debated, and where lawmakers are busiest.";

export const metadata: Metadata = {
  title: "Rankings — Billion",
  description,
  alternates: { canonical: "/rankings" },
  openGraph: { title: "Rankings — Billion", description },
};

export default function RankingsIndexPage() {
  return (
    <main className="mx-auto max-w-[920px] px-5 pt-12 pb-20 md:px-10 md:pt-20">
      <Kicker>Rankings</Kicker>
      <Headline>Bills, ranked in the open</Headline>
      <p
        className={`${SOFT} mt-5 max-w-xl text-[17px] leading-[25px] md:text-[20px] md:leading-[29px]`}
      >
        Each list states its method. The scores behind them are editorial
        estimates, not measured popularity.
      </p>
      <ol className={`${RULE} mt-10 border-t md:mt-14`}>
        {RANKING_SLUGS.map((slug, index) => (
          <li key={slug} className={`${RULE} border-b`}>
            <Link
              href={`/rankings/${slug}`}
              className="group flex items-start gap-4 py-7 no-underline md:gap-6"
            >
              <span
                className={`${GOLD} w-9 shrink-0 text-right text-[34px] leading-none font-extrabold tracking-[-0.05em] tabular-nums md:w-16 md:text-[56px]`}
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[28px] leading-[1.05] font-extrabold tracking-[-0.045em] text-white transition-colors group-hover:text-[#ffd60a] md:text-[40px]">
                  {RANKINGS[slug].title}
                </span>
                <span
                  className={`${SOFT} mt-2 block text-[15px] leading-[22px] md:text-[17px]`}
                >
                  {RANKINGS[slug].dek}
                </span>
              </span>
              <span
                aria-hidden
                className={`${GOLD} hidden pt-2 text-[28px] transition-transform group-hover:translate-x-1 sm:block`}
              >
                →
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
