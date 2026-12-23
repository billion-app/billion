import type {
  BillExplanation,
  BillTextProvenance,
  PendingPlainLines,
} from "@acme/validators";
import {
  classifyChamberDecision,
  pendingPlainLines,
  recordCitation,
} from "@acme/validators";

export interface BillTextFacts {
  type: string;
  billNumber?: string;
  explanation?: BillExplanation;
  text?: BillTextProvenance | null;
}

export function pendingBillLines(
  content: BillTextFacts,
): PendingPlainLines | null {
  if (content.type !== "bill" || content.explanation?.state !== "pending")
    return null;
  return pendingPlainLines(
    content.explanation,
    content.billNumber ?? "This measure",
  );
}

export function sourceCaption(
  text: BillTextProvenance | null | undefined,
): string | null {
  if (text?.origin === "congressional-record") {
    const citation = recordCitation(text.label);
    return `As printed in the Congressional Record${citation ? `, ${citation}` : ""}. Congress has not published its official version yet.`;
  }
  return null;
}

export function briefOriginNote(
  text: BillTextProvenance | null | undefined,
): string | null {
  return text?.origin === "congressional-record"
    ? "Explained from the Congressional Record. Congress has not published its official version yet."
    : null;
}

export function pendingActionLabel(
  text: BillTextProvenance | null | undefined,
): string {
  if (!text) return "See this on Congress.gov";
  if (text.origin === "congressional-record")
    return "Read the text as printed in the Congressional Record";
  return text.origin === "official"
    ? "Read the official text"
    : "Read the text";
}

export function floorLogLabel(action: {
  text: string;
  source?: string;
}): string | null {
  if (action.source !== "floor-log") return null;
  const chamber = classifyChamberDecision(action.text)?.chamber;
  return chamber ? `From the ${chamber} floor log` : "From the floor log";
}
