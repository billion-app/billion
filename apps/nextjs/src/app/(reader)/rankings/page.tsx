import type { Metadata } from "next";
import Link from "next/link";

import { RANKING_SLUGS, RANKINGS } from "@acme/api/rankings";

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
    <main className="mx-auto max-w-3xl px-4 py-10 md:px-8">
      <p className="text-spark text-xs font-bold tracking-widest uppercase">
        Rankings
      </p>
      <h1 className="font-display mt-3 text-4xl leading-tight font-bold tracking-[-0.02em]">
        Bills, ranked in the open
      </h1>
      <p className="text-quiet mt-3 max-w-xl font-sans text-[16px] leading-6">
        Each list states its method. The scores behind them are editorial
        estimates, not measured popularity.
      </p>
      <ul className="border-rule mt-8 border-t">
        {RANKING_SLUGS.map((slug) => (
          <li key={slug} className="border-rule border-b">
            <Link
              href={`/rankings/${slug}`}
              className="group block py-[18px] no-underline"
            >
              <h2 className="font-display text-ink-night text-[24px] leading-[28px] font-bold tracking-[-0.02em] group-hover:underline group-hover:decoration-[rgba(247,244,238,0.35)] group-hover:underline-offset-4">
                {RANKINGS[slug].title}
              </h2>
              <p className="text-quiet mt-1 font-sans text-[14px] leading-[20px]">
                {RANKINGS[slug].dek}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
