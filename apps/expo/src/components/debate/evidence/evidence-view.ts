/**
 * What a quoted source's card says about it, kept pure so every state's copy
 * and links are testable. The three states describe the quote, never the
 * person: each gets a symbol and words. Only a quote found on the page earns
 * a green check; the other two stay neutral.
 */
import type { SourceCheck, SourceQuote } from "@acme/validators";
import { splitSentences } from "@acme/validators";

import type { AppStringKey } from "~/i18n/app-strings";
import type { AppLanguage } from "~/i18n/language";

export interface EvidenceView {
  state: AppStringKey;
  symbol:
    | "checkmark.circle.fill"
    | "questionmark.circle"
    | "exclamationmark.circle";
  /** Billion found the words on the page: the one state drawn in green. */
  verified: boolean;
  /** "Checked Dec 9" and its kin: when Billion read the page, or when the quote was added. */
  when: { text: AppStringKey; at: string | null };
  /** Billion's saved copy of the page, when it read one. */
  savedCopyPath: string | null;
  screenshotPath: string | null;
}

const SYMBOL: Record<SourceCheck, EvidenceView["symbol"]> = {
  checked: "checkmark.circle.fill",
  unchecked: "questionmark.circle",
  not_found: "exclamationmark.circle",
};

export function evidenceView(source: SourceQuote): EvidenceView {
  const state: AppStringKey =
    source.check === "checked"
      ? "evidence.state.checked"
      : source.check === "not_found"
        ? "evidence.state.notFound"
        : source.screenshotId
          ? "evidence.state.uncheckedScreenshot"
          : "evidence.state.unchecked";
  return {
    state,
    symbol: SYMBOL[source.check],
    verified: source.check === "checked",
    when: {
      text:
        // The status line already says "didn't find"; the date only says when.
        source.check === "unchecked"
          ? "evidence.date.added"
          : "evidence.date.checked",
      // Posts stored before read times existed arrive from the server dated
      // by the post itself, so a missing time only means a stale cache.
      at: source.checkedAt ?? null,
    },
    savedCopyPath: source.snapshotId
      ? `/api/debate/snapshot/${source.snapshotId}`
      : null,
    screenshotPath: source.screenshotId
      ? `/api/debate/screenshot/${source.screenshotId}`
      : null,
  };
}

/** Apple Vision language hints, the reader's language first. */
export function textReaderLanguages(language: AppLanguage): string[] {
  switch (language) {
    case "es":
      return ["es-ES", "en-US"];
    case "zh":
      return ["zh-Hans", "en-US"];
    case "en":
      return ["en-US"];
  }
}

export const MIN_QUOTE_CHARS = 8;
export const MAX_QUOTE_CHARS = 600;

/**
 * The sentences of a screenshot's read text, offered as rows to keep or drop
 * so trimming a long read doesn't mean deleting it by hand.
 */
export function readSentences(text: string): string[] {
  return splitSentences(text);
}

/**
 * Like `readSentences`, from the lines Vision read. A line with no closing
 * punctuation followed by one that starts with a capital is a heading, so it
 * becomes its own row instead of running into the first sentence below it.
 */
export function readLineSentences(lines: readonly string[]): string[] {
  const blocks: string[][] = [];
  for (const line of lines.map((l) => l.trim()).filter(Boolean)) {
    const block = blocks.at(-1);
    const previous = block?.at(-1);
    const heading =
      previous !== undefined &&
      !/[-.!?:;,]["”’)]?$/u.test(previous) &&
      /^\p{Lu}/u.test(line);
    if (block && !heading) block.push(line);
    else blocks.push([line]);
  }
  return blocks.flatMap((block) => splitSentences(joinReadLines(block)));
}

/** The quote left after dropping the sentences at `dropped`, in reading order. */
export function keptWords(
  sentences: readonly string[],
  dropped: ReadonlySet<number>,
): string {
  return sentences.filter((_, i) => !dropped.has(i)).join(" ");
}

/** Joins the lines Vision read into one passage, rejoining words split at a line end. */
export function joinReadLines(lines: readonly string[]): string {
  return lines
    .map((line) => line.trim())
    .filter(Boolean)
    .reduce(
      (text, line) =>
        !text
          ? line
          : /\p{L}-$/u.test(text)
            ? text.slice(0, -1) + line
            : `${text} ${line}`,
      "",
    );
}

/**
 * Rows a screenshot read that look like headings or labels (no closing
 * punctuation), which people rarely mean to quote, so they start unticked.
 * When every row looks like one, none are: the read has no punctuation at all.
 */
export function headingRows(sentences: readonly string[]): Set<number> {
  const headings = sentences.flatMap((sentence, i) =>
    /[.!?…。！？]["”’)]?$/u.test(sentence.trim()) ? [] : [i],
  );
  return new Set(headings.length === sentences.length ? [] : headings);
}

/** How many rows from the top are unticked, before the first kept one. */
export function leadingDropped(
  count: number,
  dropped: ReadonlySet<number>,
): number {
  let n = 0;
  while (n < count && dropped.has(n)) n++;
  return n === count ? 0 : n;
}
