import type {
  BillExplanation,
  BillTextProvenance,
  PendingPlainLines,
} from "@acme/validators";
import { classifyChamberDecision, pendingPlainLines } from "@acme/validators";

/** The slice of a bill's reader payload that says what Billion can show. */
export interface BillTextFacts {
  type: string;
  billNumber?: string;
  explanation?: BillExplanation;
  text?: BillTextProvenance | null;
}

/** Floor facts for a bill the floor decided before Billion explained it. */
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

/** What the source tab says about where its words came from. */
export function sourceCaption(
  text: BillTextProvenance | null | undefined,
): string | null {
  if (text?.origin === "congressional-record") {
    return `As printed in the Congressional Record, ${text.label}. Congress has not published its official version yet.`;
  }
  return null;
}

/** The note under a brief that was written before the official text existed. */
export function briefOriginNote(
  text: BillTextProvenance | null | undefined,
): string | null {
  return text?.origin === "congressional-record"
    ? "Explained from the Congressional Record. Congress has not published its official version yet."
    : null;
}

/** The action that leads from a pending bill to its text. */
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

/** Marks a timeline step that came from a floor log, not from Congress.gov. */
export function floorLogLabel(action: {
  text: string;
  source?: string;
}): string | null {
  if (action.source !== "floor-log") return null;
  const chamber = classifyChamberDecision(action.text)?.chamber;
  return chamber ? `From the ${chamber} floor log` : "From the floor log";
}
