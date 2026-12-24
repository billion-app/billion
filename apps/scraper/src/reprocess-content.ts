import pLimit from "p-limit";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import { and, asc, eq, gt } from "@acme/db";
import { db } from "@acme/db/client";
import {
  Bill,
  ContentBrief,
  CourtCase,
  GovernmentContent,
} from "@acme/db/schema";
import { parseCourtBriefRecord } from "@acme/validators";

import type { StoredBill, Understanding } from "./bill-text/index.js";
import type { ReprocessMode } from "./utils/reprocessing-policy.js";
import type { CourtCaseData } from "./utils/types.js";
import {
  createCallBudget,
  DEFAULT_CALL_BUDGET,
  groundingFor,
  renderFullText,
  sourceForStoredBill,
} from "./bill-text/index.js";
import { databaseTarget, databaseTargetMessage } from "./env.js";
import {
  AIRateLimitError,
  generateAIArticle,
} from "./utils/ai/text-generation.js";
import { getCostSummary, resetCosts } from "./utils/costs.js";
import { explainableCourtCase } from "./utils/db/helpers.js";
import {
  understandBillText,
  upsertBillBrief,
  upsertContentLens,
  upsertCourtBrief,
} from "./utils/db/operations.js";
import { createContentHash } from "./utils/hash.js";
import {
  createLogger,
  printFooter,
  printHeader,
  printKeyValue,
} from "./utils/log.js";
import {
  isUsableAIArticle,
  isUsableExplanationSource,
  needsReprocessing,
  requiresBrief,
} from "./utils/reprocessing-policy.js";
import { refreshSourceText } from "./utils/source-refresh.js";

const logger = createLogger("reprocess");

const CONTENT_TYPES = ["bill", "government_content", "court_case"] as const;
type ContentType = (typeof CONTENT_TYPES)[number];

interface ContentItem {
  courtData?: CourtCaseData;
  id: string;
  type: ContentType;
  title: string;
  fullText: string | null;
  aiGeneratedArticle: string | null;
  thumbnailUrl: string | null;
  url: string;
  contentHash: string;
  articleType: string;
  /** Structured brief presence. Always false for types that have no brief. */
  hasBrief: boolean;
  /** Set for bills: where `sourceForStoredBill` finds the complete text. */
  bill?: StoredBill;
  billNumber: string | null;
  officialSummary: string | null;
  status: string | null;
  actions:
    | {
        date: string;
        text: string;
        type?: string;
        actionCode?: string;
      }[]
    | null;
}

interface ProcessResult {
  id: string;
  type: ContentType;
  status: "updated" | "partial" | "skipped" | "failed";
  errors: string[];
}

type AssetSelection = "all" | "briefs";

function rowState(item: ContentItem) {
  return {
    contentType: item.type,
    fullText: item.fullText,
    aiGeneratedArticle: item.aiGeneratedArticle,
    hasBrief: item.hasBrief,
  };
}

async function loadContentItems(
  type: ContentType,
  afterId?: string,
): Promise<ContentItem[]> {
  if (type === "bill") {
    const query = db
      .select({
        id: Bill.id,
        title: Bill.title,
        fullText: Bill.fullText,
        aiGeneratedArticle: Bill.aiGeneratedArticle,
        thumbnailUrl: Bill.thumbnailUrl,
        url: Bill.url,
        contentHash: Bill.contentHash,
        briefId: ContentBrief.id,
        billNumber: Bill.billNumber,
        congress: Bill.congress,
        sourceWebsite: Bill.sourceWebsite,
        officialSummary: Bill.summary,
        status: Bill.status,
        actions: Bill.actions,
      })
      .from(Bill)
      .leftJoin(
        ContentBrief,
        and(
          eq(ContentBrief.contentType, "bill"),
          eq(ContentBrief.contentId, Bill.id),
        ),
      )
      .orderBy(asc(Bill.id));
    const rows = afterId
      ? await query.where(gt(Bill.id, afterId))
      : await query;
    return rows.map(({ briefId, congress, sourceWebsite, ...row }) => ({
      ...row,
      type,
      articleType: "bill",
      hasBrief: briefId !== null,
      bill: { ...row, congress, sourceWebsite },
    }));
  }

  if (type === "government_content") {
    const query = db
      .select({
        id: GovernmentContent.id,
        title: GovernmentContent.title,
        fullText: GovernmentContent.fullText,
        aiGeneratedArticle: GovernmentContent.aiGeneratedArticle,
        thumbnailUrl: GovernmentContent.thumbnailUrl,
        url: GovernmentContent.url,
        contentHash: GovernmentContent.contentHash,
        articleType: GovernmentContent.type,
      })
      .from(GovernmentContent)
      .orderBy(asc(GovernmentContent.id));
    const rows = afterId
      ? await query.where(gt(GovernmentContent.id, afterId))
      : await query;
    return rows.map((row) => ({
      ...row,
      type,
      hasBrief: false,
      billNumber: null,
      officialSummary: null,
      status: null,
      actions: null,
    }));
  }

  const query = db
    .select({
      id: CourtCase.id,
      title: CourtCase.title,
      fullText: CourtCase.fullText,
      aiGeneratedArticle: CourtCase.aiGeneratedArticle,
      thumbnailUrl: CourtCase.thumbnailUrl,
      url: CourtCase.url,
      contentHash: CourtCase.contentHash,
      court: CourtCase.court,
      caseNumber: CourtCase.caseNumber,
      filedDate: CourtCase.filedDate,
      status: CourtCase.status,
      brief: ContentBrief.brief,
      briefHash: ContentBrief.contentHash,
    })
    .from(CourtCase)
    .leftJoin(
      ContentBrief,
      and(
        eq(ContentBrief.contentType, "court_case"),
        eq(ContentBrief.contentId, CourtCase.id),
      ),
    )
    .orderBy(asc(CourtCase.id));
  const rows = await query.where(
    afterId
      ? and(explainableCourtCase, gt(CourtCase.id, afterId))
      : explainableCourtCase,
  );
  return rows.map(({ brief, briefHash, ...row }) => ({
    ...row,
    type,
    articleType: "court case",
    hasBrief:
      briefHash === row.contentHash &&
      Boolean(parseCourtBriefRecord(brief, row.contentHash)),
    courtData: row,
    billNumber: null,
    officialSummary: null,
    actions: null,
  }));
}

async function updateContentAssets(
  item: ContentItem,
  values: { aiGeneratedArticle?: string },
): Promise<void> {
  if (Object.keys(values).length === 0) return;

  const update = { ...values, updatedAt: new Date() };
  if (item.type === "bill") {
    await db.update(Bill).set(update).where(eq(Bill.id, item.id));
  } else if (item.type === "government_content") {
    await db
      .update(GovernmentContent)
      .set(update)
      .where(eq(GovernmentContent.id, item.id));
  } else {
    await db.update(CourtCase).set(update).where(eq(CourtCase.id, item.id));
  }
}

async function updateSourceText(
  item: ContentItem & { type: "government_content" | "court_case" },
  fullText: string,
  contentHash: string,
): Promise<void> {
  const update = { fullText, contentHash, updatedAt: new Date() };
  if (item.type === "government_content") {
    await db
      .update(GovernmentContent)
      .set(update)
      .where(eq(GovernmentContent.id, item.id));
  } else {
    await db.update(CourtCase).set(update).where(eq(CourtCase.id, item.id));
  }
}

// Shared by every bill in the run that is too long to read whole.
const analysisBudget = createCallBudget(DEFAULT_CALL_BUDGET);

async function processItem(
  item: ContentItem,
  mode: ReprocessMode,
  assets: AssetSelection,
): Promise<ProcessResult> {
  let fullText = item.fullText;
  let contentHash = item.contentHash;
  // A bill's brief and lens read the understood bill, never `fullText`. The
  // reading is started by whichever of them generates first.
  let understand: (() => Promise<Understanding>) | undefined;
  if (item.bill) {
    const source = await sourceForStoredBill(item.bill);
    fullText = source ? renderFullText(source) : null;
    if (!source || !isUsableExplanationSource(fullText, item.type)) {
      return {
        id: item.id,
        type: item.type,
        status: "partial",
        errors: ["no usable bill text is stored or published"],
      };
    }
    let understood: Promise<Understanding> | undefined;
    understand = () =>
      (understood ??= understandBillText(source, {
        budget: analysisBudget,
        label: item.bill!.billNumber,
      }));
  } else if (
    item.type !== "bill" &&
    !isUsableExplanationSource(fullText, item.type)
  ) {
    logger.start(`${item.type}:${item.id} re-fetching missing source text`);
    const refreshed = await refreshSourceText({ ...item, type: item.type });
    if (!isUsableExplanationSource(refreshed, item.type)) {
      return {
        id: item.id,
        type: item.type,
        status: "partial",
        errors: ["source text is empty and re-fetch did not recover it"],
      };
    }
    fullText = refreshed;
    contentHash = createContentHash(
      JSON.stringify({ previous: item.contentHash, fullText }),
    );
    await updateSourceText({ ...item, type: item.type }, fullText, contentHash);
    logger.success(`${item.type}:${item.id} recovered source text`);
  }
  if (!fullText) {
    return {
      id: item.id,
      type: item.type,
      status: "partial",
      errors: ["source text is empty"],
    };
  }

  const errors: string[] = [];
  let replacementArticle: string | undefined;
  // Bills are read from their structured brief and no longer generate an
  // article, so producing one here would be paid-for content nothing displays —
  // and under `missing` it would recur on every run, because the bill would
  // never satisfy an article check it is not meant to satisfy.
  const shouldGenerateArticle =
    assets === "all" &&
    !requiresBrief(item.type) &&
    (mode === "replace" || !isUsableAIArticle(item.aiGeneratedArticle));
  const shouldGenerateBrief =
    (assets === "all" || assets === "briefs") &&
    requiresBrief(item.type) &&
    (mode === "replace" || !item.hasBrief);
  const [articleResult] = await Promise.allSettled([
    shouldGenerateArticle
      ? (async () => {
          for (let attempt = 1; attempt <= 2; attempt++) {
            const article = await generateAIArticle(
              item.title,
              fullText,
              item.articleType,
              item.url,
            );
            if (isUsableAIArticle(article)) return article;
            logger.warn(
              `${item.type}:${item.id} article failed quality validation (attempt ${attempt}/2)`,
            );
          }
          return undefined;
        })()
      : Promise.resolve(undefined),
  ]);

  if (articleResult.status === "fulfilled") {
    if (articleResult.value && isUsableAIArticle(articleResult.value)) {
      replacementArticle = articleResult.value;
    } else if (shouldGenerateArticle) {
      errors.push("AI article failed structural quality validation");
    }
  } else {
    errors.push(
      articleResult.reason instanceof Error
        ? articleResult.reason.message
        : String(articleResult.reason),
    );
  }

  await updateContentAssets(item, {
    ...(replacementArticle && { aiGeneratedArticle: replacementArticle }),
  });

  const effectiveArticle = replacementArticle ?? item.aiGeneratedArticle;

  // The structured brief. Previously absent from this tool entirely, which is
  // why a "fill in what is missing" pass could leave a bill with art and an
  // article and still nothing the app wants to render.
  let briefPresent = item.hasBrief;
  if (shouldGenerateBrief && (understand || item.courtData)) {
    try {
      if (item.courtData) {
        briefPresent = await upsertCourtBrief({
          contentId: item.id,
          contentHash,
          data: { ...item.courtData, fullText },
          force: mode === "replace",
        });
      } else if (understand) {
        const outcome = await upsertBillBrief({
          contentId: item.id,
          contentHash,
          bill: {
            title: item.title,
            billNumber: item.billNumber!,
            url: item.url,
            officialSummary: item.officialSummary,
            status: item.status,
            actions: item.actions,
          },
          understand,
        });
        briefPresent = outcome.status === "ready";
        if (outcome.status === "deferred") errors.push(outcome.reason);
      }
      if (briefPresent && item.courtData) {
        const [stored] = await db
          .select()
          .from(ContentBrief)
          .where(
            and(
              eq(ContentBrief.contentType, "court_case"),
              eq(ContentBrief.contentId, item.id),
            ),
          )
          .limit(1);
        const courtBrief = parseCourtBriefRecord(stored?.brief, contentHash);
        if (courtBrief)
          await db
            .update(CourtCase)
            .set({
              description: courtBrief.takeaway.text,
              updatedAt: new Date(),
            })
            .where(eq(CourtCase.id, item.id));
      }
      if (!briefPresent) errors.push("brief generation returned nothing");
    } catch (error) {
      errors.push(
        `Brief: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  if (assets === "all") {
    try {
      const understanding = await understand?.();
      if (understanding?.status === "incomplete") {
        throw new Error(`bill analysis incomplete: ${understanding.reason}`);
      }
      const lensGenerated = await upsertContentLens({
        contentId: item.id,
        contentType: item.type,
        title: item.title,
        text: understanding ? groundingFor(understanding) : fullText,
        articleType: item.articleType,
        sourceUrl: item.url,
      });
      if (!lensGenerated) {
        errors.push("Dual-Lens failed structural quality validation");
      }
    } catch (error) {
      errors.push(
        `Dual-Lens: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // Bills and courts count as complete on their briefs.
  const longFormIsUsable = requiresBrief(item.type)
    ? briefPresent
    : isUsableAIArticle(effectiveArticle);
  return {
    id: item.id,
    type: item.type,
    status: longFormIsUsable
      ? errors.length === 0
        ? "updated"
        : "partial"
      : "partial",
    errors,
  };
}

function printInventory(
  type: ContentType,
  items: ContentItem[],
  mode: ReprocessMode,
) {
  const usable = items.filter((item) =>
    isUsableExplanationSource(item.fullText, item.type),
  );
  const selected = usable.filter((item) =>
    needsReprocessing(rowState(item), mode),
  );
  printHeader(type);
  printKeyValue("Rows", items.length);
  printKeyValue("Usable source text", usable.length);
  printKeyValue("Missing/invalid source text", items.length - usable.length);
  printKeyValue(
    requiresBrief(type) ? "Missing/stale brief" : "Invalid/missing article",
    items.filter((item) =>
      requiresBrief(type)
        ? !item.hasBrief
        : !isUsableAIArticle(item.aiGeneratedArticle),
    ).length,
  );
  printKeyValue(`Selected (${mode})`, selected.length);
  printFooter();
}

const argv = await yargs(hideBin(process.argv))
  .option("type", {
    alias: "t",
    choices: [...CONTENT_TYPES, "all"] as const,
    default: "all" as const,
    description: "Content table to process",
  })
  .option("mode", {
    choices: ["missing", "replace"] as const,
    default: "replace" as const,
    description: "Backfill incomplete rows or replace all derived AI assets",
  })
  .option("limit", {
    alias: "l",
    type: "number",
    description: "Maximum selected rows per content type",
  })
  .option("after-id", {
    type: "string",
    description: "Resume after this UUID (only valid with one content type)",
  })
  .option("id", {
    type: "array",
    string: true,
    description: "Process only these content UUIDs (repeatable)",
  })
  .option("concurrency", {
    alias: "c",
    type: "number",
    default: 1,
    description: "Concurrent AI jobs (1-5)",
  })
  .option("assets", {
    choices: ["all", "briefs"] as const,
    default: "all" as const,
    description: "Regenerate every derived asset, or structured briefs only",
  })
  .option("apply", {
    type: "boolean",
    default: false,
    description:
      "Write replacements; without this flag the command is read-only",
  })
  .option("yes", {
    type: "boolean",
    default: false,
    description: "Acknowledge production writes",
  })
  .check((args) => {
    if (
      args.limit !== undefined &&
      (!Number.isInteger(args.limit) || args.limit <= 0)
    ) {
      throw new Error("--limit must be a positive integer");
    }
    if (
      !Number.isInteger(args.concurrency) ||
      args.concurrency < 1 ||
      args.concurrency > 5
    ) {
      throw new Error("--concurrency must be an integer from 1 to 5");
    }
    if (args.afterId && args.type === "all") {
      throw new Error("--after-id requires a specific --type");
    }
    if (args.afterId && args.id?.length) {
      throw new Error("--after-id and --id cannot be combined");
    }
    if (
      args.assets === "briefs" &&
      args.type !== "bill" &&
      args.type !== "court_case"
    ) {
      throw new Error("--assets briefs requires --type bill or court_case");
    }
    return true;
  })
  .strict()
  .help()
  .parse();

async function main(): Promise<void> {
  if (
    argv.apply &&
    argv.type !== "bill" &&
    argv.type !== "government_content" &&
    !argv.limit
  ) {
    throw new Error("Court brief generation requires an explicit --limit");
  }
  const databaseUrl = process.env.POSTGRES_URL;
  if (!databaseUrl) throw new Error("POSTGRES_URL is required");

  const target = databaseTarget(databaseUrl);
  if (argv.apply && target.target === "production" && !argv.yes) {
    throw new Error("Production writes require both --apply and --yes");
  }
  if (
    argv.apply &&
    !process.env.OPENROUTER_API_KEY &&
    !process.env.LOCAL_LLM_BASE_URL &&
    !process.env.DEEPSEEK_API_KEY &&
    !process.env.SCRAPER_FALLBACK_BASE_URL
  ) {
    throw new Error(
      "OPENROUTER_API_KEY, LOCAL_LLM_BASE_URL, SCRAPER_FALLBACK_BASE_URL, or deprecated DEEPSEEK_API_KEY is required when --apply is set",
    );
  }
  logger[target.target === "production" ? "warn" : "info"](
    databaseTargetMessage(databaseUrl),
  );

  const types = argv.type === "all" ? CONTENT_TYPES : [argv.type];
  const inventory = new Map<ContentType, ContentItem[]>();
  for (const type of types) {
    const items = await loadContentItems(type, argv.afterId);
    inventory.set(type, items);
    printInventory(type, items, argv.mode);
  }

  const selected = [...inventory.values()].flatMap((items) =>
    items
      .filter((item) => !argv.id?.length || argv.id.includes(item.id))
      .filter((item) => needsReprocessing(rowState(item), argv.mode))
      .slice(0, argv.limit),
  );

  printHeader("Run");
  printKeyValue("Mode", argv.mode);
  printKeyValue("Selected rows", selected.length);
  printKeyValue("Concurrency", argv.concurrency);
  printKeyValue("Assets", argv.assets);
  printKeyValue("Writes", argv.apply ? "enabled" : "disabled (inventory only)");
  printFooter();

  if (!argv.apply || selected.length === 0) return;

  resetCosts();
  const limit = pLimit(argv.concurrency);
  const results = await Promise.all(
    selected.map((item) =>
      limit(async () => {
        logger.start(`${item.type}:${item.id} ${item.title.substring(0, 80)}`);
        try {
          const result = await processItem(item, argv.mode, argv.assets);
          if (result.status === "updated") {
            logger.success(
              `${item.type}:${item.id} replaced and verified in-process`,
            );
          } else {
            logger.warn(
              `${item.type}:${item.id} ${result.status}: ${result.errors.join("; ")}`,
            );
          }
          return result;
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);
          logger.error(`${item.type}:${item.id} failed: ${message}`);
          return {
            id: item.id,
            type: item.type,
            status: "failed",
            errors: [message],
          } satisfies ProcessResult;
        }
      }),
    ),
  );

  // Re-query the database so success is based on persisted state, not only
  // provider responses or successful UPDATE calls.
  let verified = 0;
  for (const type of types) {
    const processedIds = new Set(
      results
        .filter((result) => result.type === type)
        .map((result) => result.id),
    );
    if (processedIds.size === 0) continue;
    const persisted = await loadContentItems(type);
    verified += persisted.filter(
      (item) =>
        processedIds.has(item.id) &&
        (requiresBrief(item.type)
          ? item.hasBrief
          : isUsableAIArticle(item.aiGeneratedArticle)),
    ).length;
  }

  const costs = getCostSummary();
  printHeader("Result");
  printKeyValue(
    "Updated",
    results.filter((r) => r.status === "updated").length,
  );
  printKeyValue(
    "Partial",
    results.filter((r) => r.status === "partial").length,
  );
  printKeyValue("Failed", results.filter((r) => r.status === "failed").length);
  printKeyValue("Persisted + verified", `${verified}/${results.length}`);
  printKeyValue("Estimated API cost", `$${costs.totalCost.toFixed(4)}`);
  printFooter();

  const failures = results.filter(
    (result) => result.status === "partial" || result.status === "failed",
  );
  if (failures.length > 0) {
    logger.warn(
      `Retry these IDs: ${failures.map((failure) => failure.id).join(",")}`,
    );
    if (
      failures.some((failure) =>
        failure.errors.some((error) => error.includes("rate limit")),
      )
    ) {
      throw new AIRateLimitError();
    }
    process.exitCode = 1;
  }
}

await main();
