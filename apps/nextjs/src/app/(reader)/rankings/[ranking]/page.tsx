import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isRankingSlug, RANKINGS } from "@acme/api/rankings";

import { toCardItem } from "~/lib/content-card";
import {
  MethodNote,
  RankedRow,
  RankingHeader,
  RankNumeral,
} from "../_components/ranking-parts";
import { ResultCard } from "../../browse/_components/result-card";
import { getRanking } from "../rankings-data";

export const revalidate = 3600;

interface PageProps {
  params: Promise<{ ranking: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { ranking } = await params;
  if (!isRankingSlug(ranking)) return {};
  const { title, dek } = RANKINGS[ranking];
  return {
    title: `${title} — Billion`,
    description: dek,
    alternates: { canonical: `/rankings/${ranking}` },
    openGraph: { title: `${title} — Billion`, description: dek },
  };
}

export default async function RankingPage({ params }: PageProps) {
  const { ranking } = await params;
  if (!isRankingSlug(ranking)) notFound();
  const definition = RANKINGS[ranking];
  const data = await getRanking(ranking);
  const empty =
    data.kind === "bills" ? data.items.length === 0 : data.states.length === 0;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 md:px-8">
      <RankingHeader definition={definition} updatedAt={data.updatedAt} />
      {empty ? (
        <p className="text-quiet font-sans text-[15px]">
          Nothing has moved in this window yet. Please check back soon.
        </p>
      ) : data.kind === "bills" ? (
        <ol className="border-rule border-t">
          {data.items.map((item, index) => (
            <RankedRow key={item.id} rank={index + 1} item={item} />
          ))}
        </ol>
      ) : (
        <ol className="space-y-10">
          {data.states.map((state, index) => (
            <li key={state.jurisdiction}>
              <div className="flex items-center gap-3 md:gap-5">
                <RankNumeral rank={index + 1} />
                <div>
                  <h2 className="font-display text-ink-night text-[26px] leading-tight font-bold tracking-[-0.02em]">
                    {state.name}
                  </h2>
                  <p className="text-quiet font-sans text-[13px] font-medium">
                    {state.count} {state.count === 1 ? "bill" : "bills"} moved
                    in the past {definition.windowDays} days
                  </p>
                </div>
              </div>
              <ul className="border-rule mt-3 ml-12 border-t md:ml-[76px]">
                {state.items.map((item) => (
                  <li key={item.id} className="border-rule border-b">
                    <ResultCard item={toCardItem(item)} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
      <MethodNote method={definition.method} />
    </main>
  );
}
