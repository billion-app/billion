/**
 * Hands a quoted source from the "Quote a source" sheet back to the composer
 * that opened it. The sheet is its own route, so the two screens share a key
 * rather than props.
 */
import { useSyncExternalStore } from "react";

import type { SourceQuoteInput } from "@acme/validators";

export interface EvidenceDraft {
  /** Sent as the post's `source`. */
  input: SourceQuoteInput;
  /** What the composer shows before posting. */
  preview: { text: string; label: string; imageUri?: string };
}

/** The sheet's route. Params: `draftKey`, and `debateId` for measure passages. */
export const QUOTE_SOURCE_ROUTE = "/debate/quote-source";

const drafts = new Map<string, EvidenceDraft>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export function setEvidenceDraft(key: string, draft: EvidenceDraft) {
  drafts.set(key, draft);
  notify();
}

export function clearEvidenceDraft(key: string) {
  if (drafts.delete(key)) notify();
}

export function useEvidenceDraft(key: string): EvidenceDraft | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => drafts.get(key) ?? null,
  );
}
