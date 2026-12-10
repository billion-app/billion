import type { Debate } from "@acme/db/schema";
import type {
  SourceCheck,
  SourceQuote,
  SourceQuoteInput,
} from "@acme/validators";
import { and, count, desc, eq, gt, sql } from "@acme/db";
import { db } from "@acme/db/client";
import {
  DebateAiUsage,
  DebateScreenshot,
  DebateSourceSnapshot,
} from "@acme/db/schema";
import { readingOrderText } from "@acme/validators";

import type { PageRead } from "./fetch-page";
import type { MatchMode } from "./quote-match";
import { contentHash, fetchPage } from "./fetch-page";
import { baseLabel, capturedSourceQuote } from "./official";
import { checkableQuote, quoteFoundIn } from "./quote-match";
import { debateError } from "./rules";
import { loadMeasureGraph, lock } from "./store";

/** A page with fewer words than this was not really read (a page that only loads in a browser, a video). */
export const MIN_READABLE_CHARS = 400;
/** The most of a page Billion keeps, and so the most it checks a quote against. */
export const MAX_SNAPSHOT_CHARS = 1_000_000;
/** A page read this recently is checked against the saved copy instead of fetched again. */
const REUSE_MINUTES = 10;
/**
 * Pages one person's posts may make Billion fetch. Past either limit the
 * source is stored unchecked without a fetch; the post still goes up.
 * A reused recent read and a captured document cost nothing.
 */
export const SOURCE_FETCH_BUDGET = { perHour: 30, perDay: 100 } as const;

/**
 * What a read says about a quote. Only words found on the page are
 * `checked`; `not_found` needs a page Billion actually read, so a paywalled
 * teaser or a page that only renders in a browser stays `unchecked`.
 */
export function checkAgainst(
  read: PageRead,
  quote: string,
  mode: MatchMode,
): SourceCheck {
  if (read.kind === "unread") return "unchecked";
  if (quoteFoundIn(read.text, quote, mode)) return "checked";
  return read.paywalled || read.text.length < MIN_READABLE_CHARS
    ? "unchecked"
    : "not_found";
}

export interface EvidenceDeps {
  fetchPage(url: string): Promise<PageRead>;
}

/**
 * The one place a post's quoted source becomes what readers see. A source
 * never blocks a post: words Billion can't establish are stored with
 * the state it reached. The only refusal is a screenshot that isn't the
 * writer's own.
 *
 * Words from one of the measure's captured documents are matched against the
 * captured copy; any other link is fetched and kept.
 */
export async function resolveSourceQuote(
  input: SourceQuoteInput,
  debate: typeof Debate.$inferSelect,
  writer: { userId: string },
  deps: EvidenceDeps = { fetchPage },
): Promise<SourceQuote> {
  if (input.screenshotId) {
    const [own] = await db
      .select({ id: DebateScreenshot.id })
      .from(DebateScreenshot)
      .where(
        and(
          eq(DebateScreenshot.id, input.screenshotId),
          eq(DebateScreenshot.ownerId, writer.userId),
        ),
      );
    if (!own) throw debateError("SCREENSHOT_NOT_FOUND");
  }
  const mode: MatchMode = input.via === "screenshot" ? "ocr" : "exact";
  const quote = {
    text: input.text,
    label: new URL(input.url).hostname.replace(/^www\./, ""),
    url: input.url,
    via: input.via,
    screenshotId: input.screenshotId ?? null,
  };
  if (!checkableQuote(input.text))
    return { ...quote, check: "unchecked", checkedAt: null, snapshotId: null };

  const captured = await capturedDocument(input.url, debate);
  if (captured) {
    const { graph, source } = captured;
    const text = readingOrderText(source.snapshot).slice(0, MAX_SNAPSHOT_CHARS);
    const saved = await saveRead(input.url, {
      kind: "read",
      finalUrl: source.url,
      httpStatus: 200,
      contentType: "text/plain",
      text,
      paywalled: false,
    });
    const found = quoteFoundIn(text, input.text, mode);
    return {
      ...quote,
      label:
        capturedSourceQuote(graph, source.id, input.text)?.label ??
        baseLabel(source),
      check: found ? "checked" : "not_found",
      checkedAt: saved.fetchedAt.toISOString(),
      snapshotId: saved.id,
    };
  }

  const recent = await recentRead(input.url);
  if (!recent && !(await spendFetch(writer.userId)))
    return { ...quote, check: "unchecked", checkedAt: null, snapshotId: null };
  const read = recent ?? capped(await deps.fetchPage(input.url));
  const saved = recent
    ? { id: recent.id, fetchedAt: recent.fetchedAt }
    : read.kind === "read"
      ? await saveRead(input.url, read)
      : await saveUnread(input.url, read);
  const check = checkAgainst(read, input.text, mode);
  return {
    ...quote,
    check,
    checkedAt: check === "unchecked" ? null : saved.fetchedAt.toISOString(),
    snapshotId: read.kind === "read" ? saved.id : null,
  };
}

/** Records one fetch for `userId`, or false when their budget is spent. */
async function spendFetch(userId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    await lock(tx, `debate-fetch:${userId}`);
    const [used] = await tx
      .select({
        hour: sql<number>`count(*) filter (where ${DebateAiUsage.createdAt} > now() - interval '1 hour')::int`,
        day: count(),
      })
      .from(DebateAiUsage)
      .where(
        and(
          eq(DebateAiUsage.userId, userId),
          eq(DebateAiUsage.purpose, "fetch"),
          gt(DebateAiUsage.createdAt, sql`now() - interval '1 day'`),
        ),
      );
    if (
      (used?.hour ?? 0) >= SOURCE_FETCH_BUDGET.perHour ||
      (used?.day ?? 0) >= SOURCE_FETCH_BUDGET.perDay
    )
      return false;
    await tx.insert(DebateAiUsage).values({ userId, purpose: "fetch" });
    return true;
  });
}

async function capturedDocument(
  url: string,
  debate: typeof Debate.$inferSelect,
) {
  if (!debate.measureNumber) return null;
  const loaded = await loadMeasureGraph(
    debate.electionDate,
    debate.measureNumber,
  );
  const source = loaded?.graph.sources.find((s) => s.url === url);
  return loaded && source ? { graph: loaded.graph, source } : null;
}

function capped(read: PageRead): PageRead {
  return read.kind === "read"
    ? { ...read, text: read.text.slice(0, MAX_SNAPSHOT_CHARS) }
    : read;
}

async function recentRead(url: string) {
  const [row] = await db
    .select()
    .from(DebateSourceSnapshot)
    .where(
      and(
        eq(DebateSourceSnapshot.url, url),
        eq(DebateSourceSnapshot.status, "read"),
        gt(
          DebateSourceSnapshot.fetchedAt,
          new Date(Date.now() - REUSE_MINUTES * 60_000),
        ),
      ),
    )
    .orderBy(desc(DebateSourceSnapshot.fetchedAt))
    .limit(1);
  if (!row?.text) return null;
  return {
    id: row.id,
    fetchedAt: row.fetchedAt,
    kind: "read" as const,
    finalUrl: row.finalUrl,
    httpStatus: row.httpStatus ?? 200,
    contentType: row.contentType ?? "text/html",
    text: row.text,
    // Not stored; a reused page was judged readable when it was saved.
    paywalled: false,
  };
}

interface SavedRead {
  id: string;
  fetchedAt: Date;
}

/** Saves the page's words once per distinct text, refreshing when it was seen. */
async function saveRead(
  url: string,
  read: Extract<PageRead, { kind: "read" }>,
): Promise<SavedRead> {
  const values = {
    url,
    finalUrl: read.finalUrl,
    status: "read" as const,
    httpStatus: read.httpStatus,
    contentType: read.contentType,
    contentHash: contentHash(read.text),
    text: read.text,
  };
  const [row] = await db
    .insert(DebateSourceSnapshot)
    .values(values)
    .onConflictDoUpdate({
      target: [DebateSourceSnapshot.url, DebateSourceSnapshot.contentHash],
      set: {
        fetchedAt: new Date(),
        finalUrl: values.finalUrl,
        httpStatus: values.httpStatus,
      },
    })
    .returning({
      id: DebateSourceSnapshot.id,
      fetchedAt: DebateSourceSnapshot.fetchedAt,
    });
  if (!row) throw new Error("snapshot insert returned nothing");
  return row;
}

async function saveUnread(
  url: string,
  read: Extract<PageRead, { kind: "unread" }>,
): Promise<SavedRead> {
  const [row] = await db
    .insert(DebateSourceSnapshot)
    .values({
      url,
      finalUrl: read.finalUrl,
      status: "unread",
      reason: read.reason,
      httpStatus: read.httpStatus,
      contentType: read.contentType,
    })
    .returning({
      id: DebateSourceSnapshot.id,
      fetchedAt: DebateSourceSnapshot.fetchedAt,
    });
  if (!row) throw new Error("snapshot insert returned nothing");
  return row;
}
