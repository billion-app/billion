import type { BillExplanation, BillTextProvenance } from "@acme/validators";
import { classifyChamberDecision, recordCitation } from "@acme/validators";

import type { AppTranslate } from "~/i18n/app-strings";

export type PendingExplanation = Extract<BillExplanation, { state: "pending" }>;

type Format = (value: string, options?: Intl.DateTimeFormatOptions) => string;

export function pendingExplanation(content: {
  type: string;
  explanation?: BillExplanation | undefined;
}): PendingExplanation | null {
  return content.type === "bill" && content.explanation?.state === "pending"
    ? content.explanation
    : null;
}

export interface BillPendingLines {
  facts: string[];
  waiting: string[];
}

export function billPendingLines(
  explanation: PendingExplanation,
  billNumber: string,
  t: AppTranslate,
  formatDate: Format,
): BillPendingLines {
  const { passage } = explanation;
  const facts: string[] = [];
  if (passage) {
    const date = formatDate(passage.date, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    const outcome =
      passage.result === "failed"
        ? "failed"
        : /res/i.test(billNumber)
          ? "agreed"
          : "passed";
    facts.push(t(`billPending.${outcome}.${passage.chamber}`, { date }));
    if (passage.method && passage.method !== "recorded-vote") {
      facts.push(t(`billPending.method.${passage.method}`));
    }
    if (passage.tally) {
      facts.push(
        t("billPending.tally", {
          yeas: String(passage.tally.yeas),
          nays: String(passage.tally.nays),
        }),
      );
    }
    if (passage.suspension) {
      facts.push(t(`billPending.suspension.${passage.result}`));
    }
    facts.push(
      passage.reportedBy === "floor-log"
        ? t(`billPending.from.floor-log.${passage.chamber}`)
        : t("billPending.from.congress.gov"),
    );
  } else {
    facts.push(t("billPending.noPassage", { bill: billNumber }));
  }
  const waiting = [
    t(
      explanation.awaiting === "text"
        ? "billPending.textMissing"
        : "billPending.textOut",
    ),
    t("billPending.writing"),
    t(
      explanation.awaiting === "text"
        ? "billPending.whenText"
        : "billPending.whenSoon",
    ),
  ];
  return { facts, waiting };
}

export function billPendingActionKey(
  text: Pick<BillTextProvenance, "origin"> | null | undefined,
) {
  if (!text) return "billPending.openCongress" as const;
  switch (text.origin) {
    case "congressional-record":
      return "billPending.readRecord" as const;
    case "official":
      return "billPending.readOfficial" as const;
    default:
      return "billPending.readText" as const;
  }
}

export function billTextCaption(
  text: BillTextProvenance | null | undefined,
  t: AppTranslate,
): string | null {
  if (!text) return null;
  if (text.origin === "congressional-record") {
    const label = recordCitation(text.label);
    return label
      ? t("billText.caption.congressional-record", { label })
      : t("billText.caption.congressional-record.bare");
  }
  if (text.origin === "official") {
    return t("billText.caption.official", { label: text.label });
  }
  return null;
}

export function briefFromRecordNote(
  text: BillTextProvenance | null | undefined,
  t: AppTranslate,
): string | null {
  return text?.origin === "congressional-record"
    ? t("billText.briefFromRecord")
    : null;
}

export function floorLogLabel(
  action: { text: string; source?: string },
  t: AppTranslate,
): string | null {
  if (action.source !== "floor-log") return null;
  const chamber = classifyChamberDecision(action.text)?.chamber;
  return chamber
    ? t(`billTimeline.floorLog.${chamber}`)
    : t("billTimeline.floorLog");
}

export function billPendingSpeech(lines: BillPendingLines, t: AppTranslate) {
  return [t("billPending.title"), ...lines.facts, ...lines.waiting];
}
