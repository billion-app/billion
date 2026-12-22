import { randomUUID } from "node:crypto";

import type { CourtBriefRecord } from "@acme/validators";
import { prepareReaderTranslation } from "@acme/api/lib/pretranslate-readers";
import { and, eq } from "@acme/db";
import { db } from "@acme/db/client";
import {
  Bill,
  ContentBrief,
  ContentLens,
  CourtCase,
  GovernmentContent,
} from "@acme/db/schema";
import {
  COURT_SOURCE_KINDS,
  isCurrentBillBrief,
  parseCourtBriefRecord,
} from "@acme/validators";

import type {
  BillSource,
  CallBudget,
  CompleteUnderstanding,
  Grounding,
  Understanding,
} from "../../bill-text/index.js";
import type { BriefBill } from "../ai/bill-brief.js";
import type { CourtBriefInput } from "../ai/court-brief.js";
import type { NewItemLimiter } from "../new-item-limit.js";
import type {
  BillData,
  CourtCaseData,
  GovernmentContentData,
} from "../types.js";
import {
  createCallBudget,
  createDrizzleAnalysisCache,
  DEFAULT_CALL_BUDGET,
  groundingFor,
  renderFullText,
  understandBill,
  writeBillText,
} from "../../bill-text/index.js";
import { generateBillBrief } from "../ai/bill-brief.js";
import { generateCourtBrief } from "../ai/court-brief.js";
import {
  getStructuredModelVersion,
  getTextModelVersion,
} from "../ai/provider.js";
import { windowedExcerpt } from "../ai/source-excerpt.js";
import {
  AIRateLimitError,
  framingForContentType,
  generateAIArticle,
  generateAISummary,
  generateBillHeadline,
  generateDualLens,
  isUsableDualLens,
  needsBillSummaryRegeneration,
} from "../ai/text-generation.js";
import { billHashFields, factsOnlyBill } from "../bill-announcement.js";
import { clampBillDescription } from "../bill-description.js";
import { createContentHash } from "../hash.js";
import { createLogger } from "../log.js";
import { tickProgress } from "../progress.js";
import {
  governmentContentSourceDeferralReason,
  isUsableExplanationSource,
  isUsableSourceText,
} from "../reprocessing-policy.js";
import {
  checkExistingBill,
  checkExistingCourtCase,
  checkExistingGovernmentContent,
} from "./helpers.js";
import {
  incrementAIArticlesGenerated,
  incrementExistingChanged,
  incrementExistingUnchanged,
  incrementNewEntries,
  incrementTotalProcessed,
} from "./metrics.js";

const logger = createLogger("db");
type DbExecutor = Pick<typeof db, "insert">;
const forceAIRegeneration = process.env.SCRAPER_FORCE_AI_REGEN === "1";
const skipOptionalDualLens = process.env.SCRAPER_SKIP_DUAL_LENS === "1";

type ContentData =
  | { type: "bill"; data: BillData }
  | { type: "government_content"; data: GovernmentContentData }
  | { type: "court_case"; data: CourtCaseData };

/**
 * What happened to one item, in terms the caller's cursor can act on.
 *
 * - `written`   — stored, and as complete as its sources allow.
 * - `skipped`   — deliberately not stored, and re-offering it would reach the
 *                 same conclusion. Safe for a cursor to move past.
 * - `deferred`  — not stored (or stored but not enriched), for a reason that
 *                 may not hold next time. A cursor MUST NOT move past it.
 *
 * The distinction exists because an incremental scraper only sees each item
 * once. Conflating "we decided against this" with "we could not finish this"
 * is what silently drops bills.
 */
export type UpsertOutcome =
  | { status: "written"; id: string; created: boolean }
  | { status: "skipped"; reason: string }
  | { status: "deferred"; reason: string };

export interface FederalRegisterCitation {
  url: string;
  documentNumber: string;
  publishedDate: Date;
}

/** Attach the later official citation without replacing the direct source. */
export async function mergeFederalRegisterCitation(
  contentId: string,
  citation: FederalRegisterCitation,
): Promise<boolean> {
  const [updated] = await db
    .update(GovernmentContent)
    .set({
      federalRegisterUrl: citation.url,
      federalRegisterDocumentNumber: citation.documentNumber,
      federalRegisterPublishedDate: citation.publishedDate,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(GovernmentContent.id, contentId),
        eq(GovernmentContent.source, "whitehouse.gov"),
      ),
    )
    .returning({ id: GovernmentContent.id });

  return updated !== undefined;
}

/**
 * Thrown when enrichment we committed to producing did not materialise, but
 * nothing threw — an AI call that returns an empty article, for instance.
 * Handled like any other enrichment failure so a new item is rolled back
 * rather than published half-built.
 */
class IncompleteEnrichmentError extends Error {}

function contentLabel(input: ContentData): string {
  switch (input.type) {
    case "bill":
      return `bill ${input.data.billNumber}`;
    case "government_content":
      return `${input.data.type} "${input.data.title}"`;
    case "court_case":
      return `court case ${input.data.caseNumber}`;
  }
}

/** The durable cache of section notes and digests, shared by every job that reads bills. */
export function billAnalysisCache() {
  return createDrizzleAnalysisCache(db, getStructuredModelVersion);
}

/**
 * Read a bill for its writer: whole when it fits, section by section against
 * the durable cache when it does not. `budget` is the run's, so one long bill
 * cannot spend what the rest of the run needs.
 */
export function understandBillText(
  source: BillSource,
  deps: { budget: CallBudget; label: string },
): Promise<Understanding> {
  return understandBill(source, { ...deps, cache: billAnalysisCache() });
}

const analysisDeferral = (
  understanding: Extract<Understanding, { status: "incomplete" }>,
) => `bill analysis incomplete: ${understanding.reason}`;

function briefBill(data: BillData): BriefBill {
  return {
    title: data.title,
    billNumber: data.billNumber,
    url: data.url,
    status: data.status,
    actions: data.actions,
    officialSummary: data.summary,
  };
}

/**
 * The text an item's own checks read. A bill's is the rendering of its
 * sections, the same string `writeBillText` stores in `Bill.fullText`. A
 * bill's generation never reads this string: it reads the understood bill.
 */
function sourceTextOf(input: ContentData): string | null | undefined {
  if (input.type !== "bill") return input.data.fullText;
  return input.data.source ? renderFullText(input.data.source) : undefined;
}

function hashFields(input: ContentData): string {
  switch (input.type) {
    case "bill":
      return billHashFields(input.data);
    case "government_content":
      return JSON.stringify({
        title: input.data.title,
        description: input.data.description,
        fullText: input.data.fullText,
      });
    case "court_case":
      return JSON.stringify({
        title: input.data.title,
        description: input.data.description,
        status: input.data.status,
        fullText: input.data.fullText,
        url: input.data.url,
        court: input.data.court,
        caseNumber: input.data.caseNumber,
        decisionDate: input.data.filedDate,
      });
  }
}

async function checkExisting(input: ContentData) {
  switch (input.type) {
    case "bill":
      return checkExistingBill(input.data.billNumber, input.data.sourceWebsite);
    case "government_content":
      return checkExistingGovernmentContent(input.data.url);
    case "court_case":
      return checkExistingCourtCase(input.data.caseNumber, input.data.court);
  }
}

function getUpdateTable(input: ContentData) {
  switch (input.type) {
    case "bill":
      return { table: Bill, idCol: Bill.id };
    case "government_content":
      return { table: GovernmentContent, idCol: GovernmentContent.id };
    case "court_case":
      return { table: CourtCase, idCol: CourtCase.id };
  }
}

/**
 * Every source-owned bill field that must move when Congress.gov changes,
 * except the text, which `writeBillText` owns.
 */
export function billSourceUpdateFields(data: BillData) {
  return {
    title: data.title,
    description: data.description
      ? clampBillDescription(data.description)
      : data.description,
    sponsor: data.sponsor,
    status: data.status,
    introducedDate: data.introducedDate,
    lastActionAt: data.lastActionAt,
    congress: data.congress,
    chamber: data.chamber,
    summary: data.summary,
    actions: data.actions,
    url: data.url,
    sourceUpdatedAt: data.sourceUpdatedAt,
  };
}

/** Queue the complete published reader after its explanation/lens writes finish. */
export async function upsertContent(
  input: ContentData,
  options?: Parameters<typeof writeContent>[1],
): Promise<UpsertOutcome> {
  const outcome = await writeContent(input, options);
  if (outcome.status === "written") {
    try {
      await prepareReaderTranslation(outcome.id);
    } catch {
      // The continuously running archive sweep repairs a missed queue write.
      logger.warn(
        "Reader translation preparation deferred to background sweep",
      );
    }
  }
  return outcome;
}

async function writeContent(
  input: ContentData,
  options?: {
    newItemLimiter?: NewItemLimiter;
    courtBriefGenerator?: typeof generateCourtBrief;
  },
): Promise<UpsertOutcome> {
  const newContentHash = createContentHash(hashFields(input));
  const label = contentLabel(input);

  incrementTotalProcessed();

  const fullText = sourceTextOf(input);
  const billSource = input.type === "bill" ? input.data.source : undefined;
  const analysisBudget =
    options?.newItemLimiter?.analysisCalls ??
    createCallBudget(DEFAULT_CALL_BUDGET);
  // One reading per item, shared by its summary, brief and lens, and started
  // only by the first of them that is actually going to generate.
  let understood: Promise<Understanding> | undefined;
  const understand = (): Promise<Understanding> => {
    if (!billSource) throw new Error(`${label}: no bill text to understand`);
    return (understood ??= understandBillText(billSource, {
      budget: analysisBudget,
      label,
    }));
  };
  const title = input.data.title;
  const url = input.data.url;
  const sourceDescription = input.data.description;

  if (input.type === "court_case" && !fullText?.trim()) {
    return { status: "deferred", reason: "court source text unavailable" };
  }

  if (input.type === "government_content") {
    const reason = governmentContentSourceDeferralReason(title, fullText);
    if (reason) {
      logger.warn(`${label}: ${reason}, deferring without writing`);
      return { status: "deferred", reason };
    }
  }

  const existing = await checkExisting(input);
  const courtSourceChanged =
    input.type === "court_case" &&
    Boolean(existing) &&
    existing?.contentHash !== newContentHash;

  // A short published court order can be complete evidence, unlike a bill stub.
  // A docket feed is stored and shown, but nothing is generated from it.
  const explainable =
    input.type !== "court_case" ||
    COURT_SOURCE_KINDS[input.data.sourceKind ?? "document"].explainable;
  const hasUsableText =
    explainable && isUsableExplanationSource(fullText, input.type);
  if (!hasUsableText && fullText && explainable) {
    logger.debug(
      `${label} fullText failed usability check (too short or boilerplate-heavy) — AI article will be skipped`,
    );
  }
  const hasSummarySource = Boolean(
    fullText || (input.type === "bill" && input.data.summary),
  );
  const persistedDescription = existing?.description;
  const hasPersistedSummary = Boolean(
    (sourceDescription && sourceDescription.trim()) ||
    (persistedDescription && persistedDescription.trim()),
  );
  const invalidStoredBillSummary =
    input.type === "bill" &&
    !sourceDescription &&
    hasSummarySource &&
    needsBillSummaryRegeneration(persistedDescription, {
      billNumber: input.data.billNumber,
      status: input.data.status,
      actions: input.data.actions,
    });
  let shouldGenerateSummary = false;
  let shouldGenerateArticle = false;

  // Bills are served from their structured brief, not from the long-form
  // article. `article-detail.tsx` renders the brief whenever one exists and
  // only falls back to `aiGeneratedArticle` (then to raw GPO text) when it does
  // not — which is exactly the unreadable state this change removes. Generating
  // both means paying for a wall of prose that nothing displays.
  //
  // Legacy articles remain a fallback; new court and bill explanations use briefs.
  const generatesArticle = input.type === "government_content";

  let progressKind: "new" | "changed" | "unchanged";
  if (!existing) {
    shouldGenerateSummary = !sourceDescription && hasSummarySource;
    shouldGenerateArticle = generatesArticle && hasUsableText;
    progressKind = "new";
    logger.info(`New ${label} detected`);
  } else if (existing.contentHash !== newContentHash) {
    shouldGenerateSummary = forceAIRegeneration
      ? !sourceDescription && hasSummarySource
      : input.type === "bill" || input.type === "court_case"
        ? !sourceDescription && hasSummarySource
        : !hasPersistedSummary && !sourceDescription && hasSummarySource;
    shouldGenerateArticle =
      generatesArticle &&
      (forceAIRegeneration
        ? hasUsableText
        : hasUsableText && !existing.hasArticle);
    progressKind = "changed";
    logger.info(`Content changed for ${label}`);
  } else {
    shouldGenerateSummary =
      input.type === "bill"
        ? !sourceDescription &&
          hasSummarySource &&
          (forceAIRegeneration || invalidStoredBillSummary)
        : forceAIRegeneration
          ? !sourceDescription && hasSummarySource
          : !hasPersistedSummary && !sourceDescription && hasSummarySource;
    shouldGenerateArticle =
      generatesArticle &&
      (forceAIRegeneration
        ? hasUsableText
        : hasUsableText && !existing.hasArticle);
    progressKind = "unchanged";
    logger.debug(
      shouldGenerateSummary || shouldGenerateArticle
        ? `No raw changes for ${label}, backfilling missing AI content`
        : `No changes for ${label}, skipping AI generation`,
    );
  }

  // The run's budget is a cap on *items that generate*, not on new items.
  //
  // It used to be gated on `progressKind === "new"`, which left the far more
  // expensive case uncapped: an existing bill whose content changed, or which
  // is missing a derived asset, would regenerate its brief and its dual lens
  // with no limit at all. A backfill re-walking the archive therefore ignored
  // the budget almost entirely — every bill it passed took the "changed" path,
  // because its stored text was being corrected.
  //
  // One item draws at most one slot, and only when something is actually
  // generated. A genuinely unchanged item with every asset present costs
  // nothing and must not consume budget, or a run would throttle itself to N
  // items while doing no work.
  // Set when the item is stored but knowingly left short of what it should
  // have — always for a reason a later run can resolve.
  let deferredReason: string | undefined;

  // A bill a chamber has passed is news the day it passes. When it cannot be
  // stored complete it is stored with its official facts alone, and the
  // outcome stays what it was, so a deferred bill is still retried.
  const announceIfPassed = async (): Promise<string | undefined> =>
    !existing && input.type === "bill" && !sourceDescription
      ? announcePassedBill(input.data, label)
      : undefined;

  let budgetSlotTaken = false;
  const claimBudget = (): boolean => {
    if (!options?.newItemLimiter) return true;
    if (budgetSlotTaken) return true;
    if (options.newItemLimiter.tryConsume()) {
      budgetSlotTaken = true;
      return true;
    }
    return false;
  };

  // Court cards reuse the brief takeaway instead of paying for a separate summary.
  if (input.type === "court_case") shouldGenerateSummary = false;
  const needsCourtBrief =
    input.type === "court_case" &&
    hasUsableText &&
    !(await hasCurrentCourtBrief(existing?.id, newContentHash));
  const wantsUpfrontGeneration =
    shouldGenerateSummary || shouldGenerateArticle || needsCourtBrief;
  const budgetExhausted = wantsUpfrontGeneration && !claimBudget();
  if (budgetExhausted) {
    // An item we have never stored is held back entirely rather than written
    // raw. A raw row is a bill with no description, article, lens or brief in
    // front of readers, and reporting it as stored lets the cursor move past
    // it — so "enrich it on a later run" never happens. Not storing it costs
    // us the item until the next run and nothing more.
    if (!existing) {
      if (!(await announceIfPassed())) {
        logger.info(
          `${label}: run budget reached before it could be enriched — not storing it, will retry next run`,
        );
      }
      return { status: "deferred", reason: "run budget reached" };
    }
    // A stored court case is held back too. Readers get its brief only while
    // the brief matches the stored text, so new text without a new brief would
    // show them the raw docket until a later run paid for one.
    if (input.type === "court_case") {
      logger.info(
        `${label}: run budget reached — keeping its current explanation, will retry next run`,
      );
      return { status: "deferred", reason: "run budget reached" };
    }
    // An item already in the database is a different case: refreshing its raw
    // fields is an improvement even when we cannot afford to regenerate its
    // derived assets. Do that, but still report the item as unfinished so the
    // cursor holds and the assets are picked up next run.
    shouldGenerateSummary = false;
    shouldGenerateArticle = false;
    deferredReason = "run budget reached";
    logger.info(
      `${label}: run budget reached, deferring AI enrichment to a later run`,
    );
  }

  // A court brief is built before anything is written and commits with the
  // text it explains, so a failure leaves the stored case and the brief
  // readers see exactly as they were.
  let courtBrief: CourtBriefRecord | null = null;
  if (input.type === "court_case" && needsCourtBrief) {
    const generate = options?.courtBriefGenerator ?? generateCourtBrief;
    try {
      courtBrief = parseCourtBriefRecord(
        await generate({ data: input.data, contentHash: newContentHash }),
        newContentHash,
      );
    } catch (error) {
      if (existing && !(error instanceof AIRateLimitError)) throw error;
      logger.warn(`${label}: court brief generation stopped — ${error}`);
      return {
        status: "deferred",
        reason: existing ? "AI rate limit" : "enrichment did not complete",
      };
    }
    if (!courtBrief) {
      logger.warn(
        `${label}: court brief generation failed — not storing it this run`,
      );
      return { status: "deferred", reason: "enrichment did not complete" };
    }
  }

  // A generated bill description is part of the bill's minimum usable record,
  // not an optional derived asset. Generate it before the insert so provider
  // failure cannot leave a new, summarizable bill permanently blank.
  let preGeneratedDescription: string | undefined;
  if (!existing && input.type === "bill" && !sourceDescription) {
    if (!hasSummarySource) {
      const announcedId = await announceIfPassed();
      if (announcedId) {
        return { status: "written", id: announcedId, created: true };
      }
      // Permanent as far as this run can tell: congress.gov has published
      // neither text nor a CRS summary, so there is nothing to summarise and
      // nothing a retry would change until the bill itself is updated — which
      // moves its updateDate and re-offers it anyway.
      logger.warn(`${label}: no text or summary published yet, skipping`);
      return { status: "skipped", reason: "no summary source published" };
    }
    try {
      // The CRS summary when there is one, otherwise the bill itself.
      let summarySource: string | Grounding | undefined =
        input.data.summary ?? undefined;
      if (!summarySource) {
        const understanding = await understand();
        if (understanding.status === "incomplete") {
          const reason = analysisDeferral(understanding);
          if (!(await announceIfPassed())) {
            logger.warn(`${label}: ${reason} — not storing it this run`);
          }
          return { status: "deferred", reason };
        }
        summarySource = groundingFor(understanding);
      }
      logger.start(`Generating required AI summary for ${label}`);
      preGeneratedDescription = await generateAISummary(title, summarySource, {
        billNumber: input.data.billNumber,
        status: input.data.status,
        actions: input.data.actions,
      });
      if (!preGeneratedDescription.trim()) {
        throw new Error(`AI returned an empty required summary for ${label}`);
      }
    } catch (error) {
      await announceIfPassed();
      throw error;
    }
    shouldGenerateSummary = false;
  }

  // A bill we have never stored is assembled completely before anything is
  // written. Everything below this point in the ordinary path writes the row
  // first and enriches afterwards, which leaves the bill visible with raw GPO
  // text under "Plain explainer" for the time its brief takes to generate. For
  // an existing bill that is the right trade, because the
  // row is already public and refreshing it in place only improves it. For a
  // new one it means publishing something unfinished, which is what this path
  // exists to prevent.
  //
  // The id is minted here rather than by the database so the brief can
  // reference the bill before it exists, and both rows land in one transaction.
  if (!existing && input.type === "bill" && !budgetExhausted) {
    let assembled: AssembleResult;
    try {
      assembled = await assembleNewBill({
        data: input.data,
        contentHash: newContentHash,
        description: preGeneratedDescription,
        label,
        claimBudget,
        understand,
      });
    } catch (error) {
      await announceIfPassed();
      throw error;
    }

    if (assembled.status !== "ready") {
      // Nothing was written, so there is nothing to roll back. The bill keeps
      // its place in the feed and the next run tries the whole thing again.
      if (!(await announceIfPassed())) {
        logger.warn(`${label}: ${assembled.reason} — not storing it this run`);
      }
      tickProgress({ newEntries: 0, unchanged: 0, changed: 0 });
      return { status: "deferred", reason: assembled.reason };
    }

    incrementNewEntries();
    tickProgress({ newEntries: 1, unchanged: 0, changed: 0 });
    return { status: "written", id: assembled.id, created: true };
  }

  if (progressKind === "new") incrementNewEntries();
  else if (progressKind === "changed") incrementExistingChanged();
  else incrementExistingUnchanged();

  // Phase 1: persist source fields (plus the required pre-generated bill
  // description when applicable) before optional derived assets.
  let result: { id: string; thumbnailUrl: string | null } | undefined;

  if (input.type === "bill") {
    const { source, ...d } = input.data;
    const description = d.description
      ? clampBillDescription(d.description)
      : d.description;
    // The row and its text move together, so a reader never sees new metadata
    // over the previous version's text.
    result = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(Bill)
        .values({
          ...d,
          description: preGeneratedDescription || description,
          contentHash: newContentHash,
          versions: [],
        })
        .onConflictDoUpdate({
          target: [Bill.billNumber, Bill.sourceWebsite],
          set: {
            ...billSourceUpdateFields(d),
            // Must be listed here, not just in the insert: this is the sort key
            // for every "recent" listing, so a bill that gains an action and is
            // re-scraped has to move. Omitting it would freeze each bill at
            // whatever its last action was the first time we ever stored it.
            contentHash: newContentHash,
            updatedAt: new Date(),
          },
        })
        .returning({ id: Bill.id, thumbnailUrl: Bill.thumbnailUrl });
      if (row && source) await writeBillText(tx, row.id, source);
      return row;
    });
  } else if (input.type === "government_content") {
    const d = input.data;
    const [row] = await db
      .insert(GovernmentContent)
      .values({
        ...d,
        contentHash: newContentHash,
        versions: [],
      })
      .onConflictDoUpdate({
        target: GovernmentContent.url,
        set: {
          title: d.title,
          type: d.type,
          publishedDate: d.publishedDate,
          description: d.description,
          fullText: d.fullText,
          source: d.source,
          contentHash: newContentHash,
          updatedAt: new Date(),
        },
      })
      .returning({
        id: GovernmentContent.id,
        thumbnailUrl: GovernmentContent.thumbnailUrl,
      });
    result = row;
  } else {
    const d = input.data;
    result = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(CourtCase)
        .values({
          ...d,
          ...(existing?.id ? { id: existing.id } : {}),
          contentHash: newContentHash,
          versions: [],
        })
        .onConflictDoUpdate({
          target: existing?.id
            ? CourtCase.id
            : [CourtCase.caseNumber, CourtCase.court],
          set: {
            title: d.title,
            court: d.court,
            filedDate: d.filedDate,
            // Changed court text must not keep an explanation of the prior
            // decision. The new brief's takeaway replaces it in phase two.
            description:
              d.description ?? (courtSourceChanged ? null : undefined),
            aiGeneratedArticle: courtSourceChanged ? null : undefined,
            status: d.status,
            fullText: d.fullText,
            url: d.url,
            sourceKind: d.sourceKind,
            timeline: d.timeline,
            contentHash: newContentHash,
            updatedAt: new Date(),
          },
        })
        .returning({ id: CourtCase.id, thumbnailUrl: CourtCase.thumbnailUrl });
      if (row && courtBrief)
        await persistCourtBrief(tx, row.id, newContentHash, courtBrief);
      if (row && courtSourceChanged) {
        // The API serves lenses by ID, so source refresh and invalidation must
        // commit together.
        await tx
          .delete(ContentLens)
          .where(
            and(
              eq(ContentLens.contentType, "court_case"),
              eq(ContentLens.contentId, row.id),
            ),
          );
      }
      return row;
    });
  }

  logger.debug(`${label} upserted (raw)`);

  if (!result) {
    tickProgress({
      newEntries: progressKind === "new" ? 1 : 0,
      unchanged: progressKind === "unchanged" ? 1 : 0,
      changed: progressKind === "changed" ? 1 : 0,
    });
    return { status: "deferred", reason: "upsert returned no row" };
  }

  const rowId = result.id;

  // Undo phase 1 for an item we had never stored before. The derived tables
  // hold plain uuids rather than foreign keys, so nothing cascades and each one
  // has to be cleared by hand — miss one and it orphans against a row that no
  // longer exists.
  const discardNewRow = async () => {
    const { table, idCol } = getUpdateTable(input);
    await db
      .delete(ContentLens)
      .where(
        and(
          eq(ContentLens.contentType, input.type),
          eq(ContentLens.contentId, rowId),
        ),
      );
    await db
      .delete(ContentBrief)
      .where(
        and(
          eq(ContentBrief.contentType, input.type),
          eq(ContentBrief.contentId, rowId),
        ),
      );
    await db.delete(table).where(eq(idCol, rowId));
  };

  // Phase 2: AI enrichment
  try {
    let courtTakeaway: string | undefined;
    if (input.type === "court_case" && hasUsableText) {
      const [stored] = await db
        .select()
        .from(ContentBrief)
        .where(
          and(
            eq(ContentBrief.contentId, rowId),
            eq(ContentBrief.contentType, "court_case"),
          ),
        )
        .limit(1);
      courtTakeaway = parseCourtBriefRecord(stored?.brief, newContentHash)
        ?.takeaway.text;
    }
    const existingDescription = sourceDescription || persistedDescription;
    const effectiveDescription = preGeneratedDescription || existingDescription;
    const articleType =
      input.type === "bill"
        ? "bill"
        : input.type === "government_content"
          ? input.data.type
          : "court case";

    const [description, aiGeneratedArticle] = await Promise.all([
      // Summary generation
      (async (): Promise<string | undefined> => {
        if (courtTakeaway) {
          return courtTakeaway;
        } else if (preGeneratedDescription) {
          return preGeneratedDescription;
        } else if (sourceDescription) {
          return sourceDescription;
        } else if (shouldGenerateSummary) {
          let summarySource: string | Grounding = fullText ?? "";
          if (input.type === "bill") {
            if (input.data.summary) {
              summarySource = input.data.summary;
            } else {
              const understanding = await understand();
              if (understanding.status === "incomplete") {
                deferredReason = analysisDeferral(understanding);
                return persistedDescription ?? undefined;
              }
              summarySource = groundingFor(understanding);
            }
          }
          logger.start(`Generating AI summary for ${label}`);
          return generateAISummary(
            title,
            summarySource,
            input.type === "bill"
              ? {
                  billNumber: input.data.billNumber,
                  status: input.data.status,
                  actions: input.data.actions,
                }
              : undefined,
          );
        }
        return persistedDescription ?? undefined;
      })(),

      // Article generation
      (async (): Promise<string | undefined> => {
        if (shouldGenerateArticle && hasUsableText) {
          logger.start(`Generating AI article for ${label}`);
          const article = await generateAIArticle(
            title,
            fullText!,
            articleType,
            url,
          );
          if (article) {
            incrementAIArticlesGenerated();
            return article;
          }
          // For an item we are storing for the first time this is the whole
          // point of storing it, so treat an empty result as a failure rather
          // than shipping a bill with nothing to read. An item already in the
          // database keeps its old behaviour, except court refreshes: their
          // stale article has been invalidated and the job must retry.
          if (!existing || input.type === "court_case") {
            throw new IncompleteEnrichmentError(
              `AI article generation returned an empty result for ${label}`,
            );
          }
          logger.warn(
            `AI article generation returned empty result for ${label}`,
          );
        } else if (existing?.hasArticle) {
          logger.debug(`Using existing AI article for ${label}`);
        }
        return undefined;
      })(),
    ]);

    // Only UPDATE if something was generated
    const courtDescriptionWasCleared =
      input.type === "court_case" && courtSourceChanged && !sourceDescription;
    const hasCurrentCourtTakeaway =
      courtDescriptionWasCleared && courtTakeaway !== undefined;
    const hasNewDescription =
      description !== undefined &&
      (hasCurrentCourtTakeaway || description !== effectiveDescription);
    if (hasNewDescription || aiGeneratedArticle !== undefined) {
      const { table, idCol } = getUpdateTable(input);
      await db
        .update(table)
        .set({
          ...(hasNewDescription && { description }),
          ...(aiGeneratedArticle !== undefined && { aiGeneratedArticle }),
          updatedAt: new Date(),
        })
        .where(eq(idCol, result.id));
      logger.success(`${label} enriched with AI content`);
    }

    // Generate and cache the derived assets. Past-budget items are skipped
    // along with every other derived asset: the lens runs an agentic research
    // loop, and it is the budget's whole purpose to not pay for that on an item
    // we are only persisting raw. The retroactive jobs backfill them.
    if (
      hasUsableText &&
      !budgetExhausted &&
      !skipOptionalDualLens &&
      input.type !== "bill"
    ) {
      await upsertContentLens({
        contentId: rowId,
        contentType: input.type,
        title,
        text: fullText!,
        articleType,
        claimBudget,
        sourceUrl: url,
      });
    }

    // A bill's brief and lens both read the understood bill. The brief goes
    // first: it decides whether the bill has to be analysed at all, and a
    // current brief means the analysis the lens needs is already cached.
    if (hasUsableText && !budgetExhausted && input.type === "bill") {
      const brief = await upsertBillBrief({
        contentId: rowId,
        contentHash: newContentHash,
        bill: briefBill(input.data),
        understand,
        claimBudget,
      });
      if (brief.status === "deferred" && brief.cause === "analysis") {
        deferredReason = brief.reason;
      }
      if (brief.status !== "deferred" && !skipOptionalDualLens) {
        const understanding = await understand();
        if (understanding.status === "incomplete") {
          deferredReason = analysisDeferral(understanding);
        } else {
          await upsertContentLens({
            contentId: rowId,
            contentType: "bill",
            title,
            text: groundingFor(understanding),
            articleType,
            claimBudget,
            sourceUrl: url,
          });
        }
      }
    }

    if (
      input.type === "bill" &&
      !budgetExhausted &&
      (progressKind === "changed" || forceAIRegeneration)
    ) {
      const headline = await billHeadlineOrUndefined(input.data, label);
      if (headline) {
        await db
          .update(Bill)
          .set({ headline, headlineContentHash: newContentHash })
          .where(and(eq(Bill.id, rowId), eq(Bill.contentHash, newContentHash)));
      }
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    // Nothing half-built survives a first store. Roll the row back and report
    // the item as unfinished so the caller's cursor holds and the next run
    // gets another attempt at the whole thing.
    if (!existing) {
      await discardNewRow();
      logger.warn(
        `${label}: enrichment did not complete (${detail}) — removed the partial row, will retry next run`,
      );
      return { status: "deferred", reason: "enrichment did not complete" };
    }
    if (error instanceof AIRateLimitError) {
      logger.warn(
        `AI rate limit hit — ${label} kept its existing content, will retry next run`,
      );
      deferredReason = "AI rate limit";
    } else {
      throw error;
    }
  }

  tickProgress({
    newEntries: progressKind === "new" ? 1 : 0,
    unchanged: progressKind === "unchanged" ? 1 : 0,
    changed: progressKind === "changed" ? 1 : 0,
  });

  return deferredReason
    ? { status: "deferred", reason: deferredReason }
    : { status: "written", id: rowId, created: progressKind === "new" };
}

/**
 * Generate (or refresh) the cached dual-lens perspectives for a content item.
 * Skips generation when a row already exists for the current contentHash and
 * lens contract version, so unchanged, current content never re-pays for an LLM
 * call. AIRateLimitError propagates to the caller's rate-limit handler.
 */
export async function upsertContentLens(args: {
  contentId: string;
  contentType: "bill" | "government_content" | "court_case";
  title: string;
  /**
   * What the lens reads. A bill passes its grounding. A court or government
   * document passes its full text, of which the lens reads an excerpt.
   */
  text: Grounding | string;
  articleType: string;
  claimBudget?: () => boolean;
  sourceUrl?: string;
}): Promise<boolean> {
  const { contentId, contentType, title, text, articleType, claimBudget } =
    args;
  const modelVersion = `${getTextModelVersion()}:concrete-examples-v2`;
  const grounding = typeof text === "string" ? windowedExcerpt(text) : text;

  // Key the cache on what the lens actually reads, not on the item's overall
  // contentHash. That hash also covers status, description and summary, so a
  // routine action update ("Referred to committee" -> "Received in the
  // Senate") invalidated it and paid for a fresh agentic research loop that
  // could only ever come back with the same argument — or a worse one. The
  // lens is nondeterministic and overwritten in place, so a needless
  // regeneration is a coin flip on losing a good result.
  //
  // A bill is keyed on its grounding. A court or government document keeps
  // the key it has always had, its whole text, so no stored lens is orphaned.
  const lensCacheKey = createContentHash(
    JSON.stringify({
      title,
      fullText: typeof text === "string" ? text : text.key,
      articleType,
      modelVersion,
    }),
  );

  const [existing] = await db
    .select({
      contentHash: ContentLens.contentHash,
      lensData: ContentLens.lensData,
      modelVersion: ContentLens.modelVersion,
    })
    .from(ContentLens)
    .where(
      and(
        eq(ContentLens.contentId, contentId),
        eq(ContentLens.contentType, contentType),
      ),
    )
    .limit(1);

  if (
    !forceAIRegeneration &&
    existing?.contentHash === lensCacheKey &&
    existing.modelVersion === modelVersion &&
    isUsableDualLens(existing.lensData)
  ) {
    logger.debug(`Dual-lens already cached for ${contentId}`);
    return true;
  }

  // Claimed after the cache check, never before: a cached lens costs nothing
  // and must not spend a slot. This loop is the single most expensive step in
  // the pipeline, so it is exactly what the budget exists to bound.
  if (claimBudget && !claimBudget()) {
    logger.info(
      `Run budget reached, deferring dual-lens for ${contentId} to a later run`,
    );
    return false;
  }

  const lens = await generateDualLens(
    title,
    grounding,
    articleType,
    framingForContentType(contentType),
    args.sourceUrl,
  );
  if (!lens) {
    logger.warn(`Dual-lens generation returned null for ${contentId}`);
    return false;
  }

  await db
    .insert(ContentLens)
    .values({
      contentId,
      contentType,
      contentHash: lensCacheKey,
      lensData: {
        ...lens,
        generatedAt: new Date().toISOString(),
        modelVersion,
      },
      modelVersion,
    })
    .onConflictDoUpdate({
      target: [ContentLens.contentType, ContentLens.contentId],
      set: {
        contentHash: lensCacheKey,
        lensData: {
          ...lens,
          generatedAt: new Date().toISOString(),
          modelVersion,
        },
        modelVersion,
        updatedAt: new Date(),
      },
    });

  logger.success(`Cached dual-lens for ${contentId}`);
  return true;
}

/**
 * Store a bill a chamber has passed with its official facts alone: no text, no
 * description and no brief. The reader shows such a row as passed and awaiting
 * its explanation. Returns the row's id, or undefined for a bill no chamber
 * has passed.
 *
 * Storing it twice changes nothing: a second caller keeps the first row.
 */
async function announcePassedBill(
  data: BillData,
  label: string,
): Promise<string | undefined> {
  const announcement = factsOnlyBill(data);
  if (!announcement) return undefined;
  const [inserted] = await db
    .insert(Bill)
    .values({
      ...announcement.row,
      contentHash: announcement.contentHash,
      versions: [],
    })
    .onConflictDoNothing({ target: [Bill.billNumber, Bill.sourceWebsite] })
    .returning({ id: Bill.id });
  if (inserted) {
    incrementNewEntries();
    tickProgress({ newEntries: 1, unchanged: 0, changed: 0 });
    logger.success(`${label} announced as passed, explanation to follow`);
    return inserted.id;
  }
  const [stored] = await db
    .select({ id: Bill.id })
    .from(Bill)
    .where(
      and(
        eq(Bill.billNumber, data.billNumber),
        eq(Bill.sourceWebsite, data.sourceWebsite),
      ),
    )
    .limit(1);
  return stored?.id;
}

type AssembleResult =
  | { status: "ready"; id: string }
  | { status: "incomplete"; reason: string };

/**
 * What a brand-new bill must have before it is allowed into the database.
 *
 * Exported and pure so the rule is testable and hard to loosen by accident:
 * every condition here corresponds to something a reader would otherwise see
 * broken on the detail screen. Loosening one brings back the placeholder art
 * and raw-GPO-text state this path exists to prevent.
 *
 * The dual lens is deliberately absent. It is additive, its research loop can
 * legitimately return nothing, and the UI omits it cleanly — gating on it would
 * suppress good bills for a reason no reader would ever notice.
 */
export function newBillReadiness(candidate: {
  description?: string | null;
  fullText?: string | null;
  hasBrief: boolean;
}): { ready: boolean; reason?: string } {
  if (!candidate.description?.trim()) {
    return { ready: false, reason: "no description could be produced" };
  }
  if (!isUsableSourceText(candidate.fullText)) {
    return { ready: false, reason: "no usable bill text yet" };
  }
  if (!candidate.hasBrief) {
    return { ready: false, reason: "brief generation failed" };
  }
  return { ready: true };
}

/**
 * A headline is optional: a bill without a current one leads with its
 * description, and `backfill-bill-headlines` fills the gap later. So a failed
 * generation is logged and never holds a bill back.
 */
async function billHeadlineOrUndefined(
  data: BillData,
  label: string,
): Promise<string | undefined> {
  const source =
    data.summary?.trim() ||
    (data.source ? renderFullText(data.source).trim() : undefined);
  if (!source) return undefined;
  try {
    return await generateBillHeadline(data.title, source, {
      billNumber: data.billNumber,
      status: data.status,
      actions: data.actions,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    logger.warn(`${label}: no headline this run (${detail})`);
    return undefined;
  }
}

/**
 * Build every required asset for a brand-new bill, then write the bill and its
 * brief in a single transaction.
 *
 * "Required" is deliberately narrow: a description and a structured brief.
 * Generated header art is absent while the video feed is disabled. The dual
 * lens is *not* required: it runs an
 * agentic research loop that can legitimately come back empty, and the UI
 * degrades cleanly without it, so gating on it would suppress good bills for a
 * reason readers would never see.
 *
 * Nothing here writes until every required piece exists, so a failure at any
 * point leaves the database exactly as it was. There is no partial row to clean
 * up and no window in which a reader can see an unfinished bill.
 */
async function assembleNewBill(args: {
  data: BillData;
  contentHash: string;
  description?: string;
  label: string;
  claimBudget: () => boolean;
  understand: () => Promise<Understanding>;
}): Promise<AssembleResult> {
  const { contentHash, label } = args;
  const { source, ...data } = args.data;
  const description = args.description ?? data.description;
  const fullText = source ? renderFullText(source) : undefined;

  // Cheap preconditions first, so a bill that can never be completed this run
  // does not spend budget or a generation call finding that out. The brief is
  // stubbed as present here because it has not been attempted yet. The same
  // rule runs again for real once it has.
  const precheck = newBillReadiness({
    description,
    fullText,
    hasBrief: true,
  });
  if (!precheck.ready) {
    return { status: "incomplete", reason: precheck.reason! };
  }
  // Narrowing for the compiler; `newBillReadiness` already rejected both.
  if (!description || !source || !fullText) {
    return { status: "incomplete", reason: "missing description or text" };
  }
  if (!args.claimBudget()) {
    return { status: "incomplete", reason: "run budget reached" };
  }

  const understanding = await args.understand();
  if (understanding.status === "incomplete") {
    return { status: "incomplete", reason: analysisDeferral(understanding) };
  }

  const billId = randomUUID();

  logger.start(`Assembling ${label} before storing it`);

  const [brief, headline] = await Promise.all([
    buildBillBriefRecord({
      bill: briefBill(args.data),
      understanding,
    }),
    billHeadlineOrUndefined(args.data, label),
  ]);
  if (!brief) {
    return { status: "incomplete", reason: "brief generation failed" };
  }

  const readiness = newBillReadiness({
    description,
    fullText,
    hasBrief: Boolean(brief),
  });
  if (!readiness.ready) {
    return {
      status: "incomplete",
      reason: readiness.reason ?? "required bill content is incomplete",
    };
  }

  // Every required asset now exists in memory. The single transaction below is
  // the first and only write: either the bill and its brief both become
  // visible together, or none of them ever existed.
  await db.transaction(async (tx) => {
    await tx.insert(Bill).values({
      ...data,
      id: billId,
      description: clampBillDescription(description),
      ...(headline && { headline, headlineContentHash: contentHash }),
      contentHash,
      versions: [],
    });
    await writeBillText(tx, billId, source);
    await persistBillBrief(tx, billId, contentHash, brief);
  });

  logger.success(`${label} stored complete (brief)`);

  // The lens comes after the commit, on purpose. It is additive rather than
  // required, so it must not be able to hold back a bill that is otherwise
  // complete — and its research loop is far slower than everything above, so
  // running it inside the transaction would hold a connection open for minutes.
  // A failure here leaves a complete bill with no lens, which `retroactive-
  // lenses` fills in later.
  if (!skipOptionalDualLens) {
    try {
      await upsertContentLens({
        contentId: billId,
        contentType: "bill",
        title: data.title,
        text: groundingFor(understanding),
        articleType: "bill",
        claimBudget: args.claimBudget,
        sourceUrl: data.url,
      });
    } catch (error) {
      logger.warn(
        `Dual lens failed for ${label} — the bill is stored and complete without it: ${
          error instanceof Error ? error.message : error
        }`,
      );
    }
  }

  return { status: "ready", id: billId };
}

/**
 * A structured brief, generated but not yet stored.
 *
 * Split out so the required assets are produced before any row exists and the
 * bill can be written complete in one transaction.
 */
export interface BuiltBillBrief {
  brief: NonNullable<Awaited<ReturnType<typeof generateBillBrief>>> & {
    generatedAt: string;
    modelVersion: string;
  };
  modelVersion: string;
}

/** Generate a brief in memory. Returns null when generation fails. */
export async function buildBillBriefRecord(args: {
  bill: BriefBill;
  understanding: CompleteUnderstanding;
}): Promise<BuiltBillBrief | null> {
  const generated = await generateBillBrief(args);
  if (!generated) {
    logger.warn(`Brief generation returned null for ${args.bill.billNumber}`);
    return null;
  }

  const modelVersion = generated.modelVersion;
  return {
    brief: {
      ...generated,
      generatedAt: new Date().toISOString(),
      modelVersion,
    },
    modelVersion,
  };
}

/**
 * Write a previously built brief. Takes an executor so it can run inside the
 * same transaction as the bill row it describes.
 */
export async function persistBillBrief(
  executor: DbExecutor,
  contentId: string,
  contentHash: string,
  record: BuiltBillBrief,
): Promise<void> {
  await executor
    .insert(ContentBrief)
    .values({
      contentId,
      contentType: "bill",
      contentHash,
      brief: record.brief,
      modelVersion: record.modelVersion,
    })
    .onConflictDoUpdate({
      target: [ContentBrief.contentType, ContentBrief.contentId],
      set: {
        contentHash,
        brief: record.brief,
        modelVersion: record.modelVersion,
        updatedAt: new Date(),
      },
    });
}

/**
 * `deferred` is a brief that could not be attempted this run: the item budget
 * was spent (`budget`), or the bill's analysis did not finish (`analysis`). A
 * later run can succeed at either. `failed` is a generation that ran and
 * produced nothing.
 */
export type BriefOutcome =
  | { status: "ready" }
  | { status: "deferred"; cause: "budget" | "analysis"; reason: string }
  | { status: "failed" };

/**
 * Generate (or refresh) the stored brief for a bill. Skips everything when a
 * current brief exists for this contentHash, so an unchanged bill is never
 * analysed or written again. `understand` is called only past that check and
 * past the item budget. AIRateLimitError propagates to the caller.
 */
export async function upsertBillBrief(args: {
  contentId: string;
  contentHash: string;
  bill: BriefBill;
  understand: () => Promise<Understanding>;
  claimBudget?: () => boolean;
}): Promise<BriefOutcome> {
  const { billNumber } = args.bill;
  const [existing] = await db
    .select({
      contentHash: ContentBrief.contentHash,
      brief: ContentBrief.brief,
    })
    .from(ContentBrief)
    .where(
      and(
        eq(ContentBrief.contentId, args.contentId),
        eq(ContentBrief.contentType, "bill"),
      ),
    )
    .limit(1);

  if (
    !forceAIRegeneration &&
    existing?.contentHash === args.contentHash &&
    isCurrentBillBrief(existing.brief)
  ) {
    logger.debug(`Brief already cached for ${billNumber}`);
    return { status: "ready" };
  }

  // Same contract as the lens: only a real generation draws on the budget.
  if (args.claimBudget && !args.claimBudget()) {
    logger.info(
      `Run budget reached, deferring brief for ${billNumber} to a later run`,
    );
    return {
      status: "deferred",
      cause: "budget",
      reason: "run budget reached",
    };
  }

  const understanding = await args.understand();
  if (understanding.status === "incomplete") {
    const reason = analysisDeferral(understanding);
    logger.info(`${billNumber}: ${reason}, deferring its brief to a later run`);
    return { status: "deferred", cause: "analysis", reason };
  }

  const record = await buildBillBriefRecord({
    bill: args.bill,
    understanding,
  });
  if (!record) return { status: "failed" };

  await persistBillBrief(db, args.contentId, args.contentHash, record);

  logger.success(`Cached brief for ${billNumber}`);
  return { status: "ready" };
}

async function hasCurrentCourtBrief(
  contentId: string | undefined,
  contentHash: string,
): Promise<boolean> {
  if (!contentId || forceAIRegeneration) return false;
  const [row] = await db
    .select()
    .from(ContentBrief)
    .where(
      and(
        eq(ContentBrief.contentType, "court_case"),
        eq(ContentBrief.contentId, contentId),
      ),
    )
    .limit(1);
  return (
    row?.contentHash === contentHash &&
    Boolean(parseCourtBriefRecord(row.brief, contentHash))
  );
}

/** The injectable writer is a deterministic fixture seam; production uses the real generator. */
export async function upsertCourtBrief(
  args: CourtBriefInput & {
    contentId: string;
    claimBudget?: () => boolean;
    force?: boolean;
  },
  generate = generateCourtBrief,
): Promise<boolean> {
  if (
    !args.force &&
    (await hasCurrentCourtBrief(args.contentId, args.contentHash))
  )
    return true;
  if (args.claimBudget && !args.claimBudget()) return false;
  const generated = await generate(args);
  const brief = parseCourtBriefRecord(generated, args.contentHash);
  if (!brief) return false;
  await persistCourtBrief(db, args.contentId, args.contentHash, brief);
  return true;
}

async function persistCourtBrief(
  executor: DbExecutor,
  contentId: string,
  contentHash: string,
  brief: CourtBriefRecord,
): Promise<void> {
  await executor
    .insert(ContentBrief)
    .values({
      contentId,
      contentType: "court_case",
      contentHash,
      brief,
      modelVersion: brief.modelVersion,
    })
    .onConflictDoUpdate({
      target: [ContentBrief.contentType, ContentBrief.contentId],
      set: {
        contentHash,
        brief,
        modelVersion: brief.modelVersion,
        updatedAt: new Date(),
      },
    });
}
