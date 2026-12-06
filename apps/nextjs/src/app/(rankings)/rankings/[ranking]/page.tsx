import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isRankingSlug, RANKINGS } from "@acme/api/rankings";

import {
  GOLD,
  MethodNote,
  RankedBill,
  RankedRow,
  RankingHeader,
  RankNumeral,
  RULE,
  SOFT,
} from "../_components/ranking-parts";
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
    <main className="mx-auto max-w-[920px] px-5 pt-12 pb-20 md:px-10 md:pt-20">
      <RankingHeader definition={definition} updatedAt={data.updatedAt} />
      {empty ? (
        <p className={`${SOFT} text-[17px]`}>
          Nothing has moved in this window yet. Please check back soon.
        </p>
      ) : data.kind === "bills" ? (
        <ol className={`${RULE} border-t`}>
          {data.items.map((item, index) => (
            <RankedRow key={item.id} rank={index + 1} item={item} />
          ))}
        </ol>
      ) : (
        <ol className="space-y-14 md:space-y-20">
          {data.states.map((state, index) => (
            <li key={state.jurisdiction}>
              <div className="flex items-end gap-4 md:gap-6">
                <RankNumeral rank={index + 1} />
                <div>
                  <h2 className="text-[34px] leading-none font-extrabold tracking-[-0.045em] md:text-[52px]">
                    {state.name}
                  </h2>
                  <p className={`${SOFT} mt-2 text-[15px] font-medium`}>
                    <span className={`${GOLD} font-bold`}>{state.count}</span>{" "}
                    {state.count === 1 ? "bill" : "bills"} moved in the past{" "}
                    {definition.windowDays} days
                  </p>
                </div>
              </div>
              <ul className={`${RULE} mt-5 border-t md:ml-[88px]`}>
                {state.items.map((item) => (
                  <li key={item.id} className={`${RULE} border-b`}>
                    <RankedBill item={item} />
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
