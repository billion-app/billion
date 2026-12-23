"use client";

import type { BillTextProvenance, PendingPlainLines } from "@acme/validators";

import { pendingActionLabel } from "~/lib/bill-text";
import { Icon } from "../../_components/icon";
import { useReadOriginal } from "./reader-body";

export function BillPending({
  lines,
  text,
  congressUrl,
}: {
  lines: PendingPlainLines;
  text: BillTextProvenance | null;
  congressUrl: string;
}) {
  const readOriginal = useReadOriginal();
  const action =
    "mt-5 inline-flex h-12 items-center gap-2 rounded-[14px] border px-6 font-sans text-[15px] font-semibold";
  return (
    <section data-testid="bill-pending">
      <h2 className="font-display text-[26px] leading-[32px] font-bold tracking-[-0.02em]">
        What Congress did
      </h2>
      <div className="mt-3 flex flex-col gap-2 font-sans text-[16px] leading-[26px] text-white/[0.86]">
        {lines.facts.map((line, index) => (
          <p
            key={line}
            className={index === 0 ? "font-semibold text-white" : undefined}
          >
            {line}
          </p>
        ))}
      </div>
      <div className="mt-5 flex flex-col gap-2 font-sans text-[16px] leading-[26px] text-white/[0.86]">
        {lines.waiting.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      {text ? (
        <button
          type="button"
          onClick={readOriginal}
          data-testid="bill-pending-read"
          className={`border-card-border text-ink-night hover:bg-slate cursor-pointer ${action}`}
        >
          {pendingActionLabel(text)} <Icon name="arrowRight" size={15} />
        </button>
      ) : (
        <a
          href={congressUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="bill-pending-read"
          className={`border-card-border text-ink-night hover:bg-slate no-underline ${action}`}
        >
          {pendingActionLabel(text)} <Icon name="external" size={15} />
        </a>
      )}
    </section>
  );
}
