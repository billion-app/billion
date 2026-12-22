"use client";

import { useState } from "react";

import type { CourtParties, CourtTimelineEntry } from "@acme/validators";

import {
  courtTimelineView,
  partiesLine,
  showsRawType,
  timelineHeading,
} from "~/lib/court-timeline";
import { Icon } from "../../_components/icon";
import { useReadOriginal } from "./reader-body";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * A court case with no brief: the steps the court has posted, newest first.
 * Nothing here is written by a model. Each line is a fixed plain sentence for
 * the kind of filing, with the court's own name for it kept beneath.
 */
export function CourtTimelineCard({
  courtName,
  caseNumber,
  docketUrl,
  parties,
  isAppeal,
  hasEnded,
  steps,
  accent,
}: {
  courtName: string;
  caseNumber: string;
  docketUrl: string;
  parties?: CourtParties | null;
  isAppeal?: boolean;
  hasEnded?: boolean;
  steps: readonly CourtTimelineEntry[];
  accent: string;
}) {
  const [minorShown, setMinorShown] = useState(false);
  const { visible, minorCount, canToggle } = courtTimelineView(
    steps,
    minorShown,
  );
  const whoLine = partiesLine(parties, isAppeal ?? false);
  return (
    <section data-testid="court-timeline" aria-label="Case timeline">
      {whoLine ? (
        <p
          data-testid="court-timeline-parties"
          className="mb-3 font-sans text-[17px] leading-[26px] font-semibold text-white"
        >
          {whoLine}
        </p>
      ) : null}
      <h2 className="font-display text-[26px] leading-[32px] font-bold tracking-[-0.02em]">
        {timelineHeading(hasEnded ?? false)}
      </h2>
      <p className="text-quiet mt-2 font-sans text-[14px] leading-[20px]">
        {courtName} · {caseNumber}
      </p>

      {visible.length === 0 ? (
        <p className="mt-6 font-sans text-[16px] leading-[26px] text-white/[0.86]">
          The court has not posted a step we can show yet.
        </p>
      ) : (
        <ol className="m-0 mt-6 list-none p-0">
          {visible.map((step, index) => {
            const major = step.significance === "major";
            return (
              <li
                key={`${step.date}-${step.rawType}-${index}`}
                className="flex gap-4"
              >
                <div className="flex w-3 shrink-0 flex-col items-center pt-[7px]">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border-2"
                    style={{
                      borderColor: major ? accent : "var(--digest-hair-3)",
                      backgroundColor: major ? accent : "transparent",
                    }}
                  />
                  {index < visible.length - 1 ? (
                    <span
                      className="w-[2px] flex-1"
                      style={{
                        backgroundColor: "var(--digest-hair-2)",
                        minHeight: 18,
                      }}
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1 pb-6">
                  <p
                    className="font-sans text-[12px] font-bold tracking-[0.06em] uppercase"
                    style={{ color: accent }}
                  >
                    {formatDate(step.date)}
                  </p>
                  <p
                    className={
                      major
                        ? "mt-1 font-sans text-[17px] leading-[26px] font-semibold text-white"
                        : "mt-1 font-sans text-[15px] leading-[23px] text-white/[0.78]"
                    }
                  >
                    {step.plain}
                  </p>
                  {showsRawType(step) ? (
                    <p className="text-quiet mt-1 font-sans text-[13px] leading-[19px]">
                      The court calls it: {step.rawType}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {canToggle ? (
        <button
          type="button"
          onClick={() => setMinorShown((value) => !value)}
          aria-expanded={minorShown}
          data-testid="court-timeline-minor"
          className="border-card-border text-ink-night hover:bg-slate mb-6 inline-flex h-11 cursor-pointer items-center gap-2 rounded-[12px] border px-4 font-sans text-[14px] font-semibold"
        >
          {minorShown
            ? "Hide smaller steps"
            : `Show ${minorCount} smaller ${minorCount === 1 ? "step" : "steps"}`}
        </button>
      ) : null}

      <p className="text-quiet font-sans text-[13px] leading-[19px]">
        Each step is the court&apos;s public notice that something was filed.
        Billion has not read the documents.
      </p>
      <a
        href={docketUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="court-timeline-docket"
        className="bg-primary-blue mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[14px] font-sans text-[15px] font-semibold text-white no-underline hover:brightness-110 sm:w-auto sm:px-6"
      >
        See the court&apos;s own record <Icon name="external" size={16} />
      </a>
      <p className="text-quiet mt-2 font-sans text-[13px] leading-[19px]">
        The court&apos;s site asks for a PACER account and may charge a small
        fee.
      </p>
    </section>
  );
}

/** A court document nobody has explained yet: say so, and keep the original one click away. */
export function CourtSummaryPending() {
  const readOriginal = useReadOriginal();
  return (
    <section data-testid="court-summary-pending">
      <h2 className="font-display text-[26px] leading-[32px] font-bold tracking-[-0.02em]">
        The plain-language summary is not ready yet.
      </h2>
      <p className="mt-3 font-sans text-[16px] leading-[26px] text-white/[0.86]">
        Billion has not finished explaining this court record in plain words.
        The court&apos;s own text is still there to read.
      </p>
      <button
        type="button"
        onClick={readOriginal}
        data-testid="court-pending-read"
        className="border-card-border text-ink-night hover:bg-slate mt-5 inline-flex h-12 cursor-pointer items-center gap-2 rounded-[14px] border px-6 font-sans text-[15px] font-semibold"
      >
        Read the original <Icon name="arrowRight" size={15} />
      </button>
    </section>
  );
}
