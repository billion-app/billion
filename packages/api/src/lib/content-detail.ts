import { TRPCError } from "@trpc/server";

import { and, asc, eq, inArray, sql } from "@acme/db";
import { clampBillDescription } from "@acme/db/bill-description";
import { db } from "@acme/db/client";
import {
  EXECUTIVE_ORDER_FALLBACK_IMAGE_URL,
  resolveContentImageUrl,
} from "@acme/db/content-images";
import {
  Bill,
  BillTextSection,
  BillTextVersion,
  BriefChangeImage,
  ContentBrief,
  ContentImage,
  ContentLens,
  CourtCase,
  GovernmentContent,
} from "@acme/db/schema";
import {
  billExplanation,
  billTextProvenance,
  parseBillBriefRecord,
  parseCourtBriefRecord,
  pendingPlainText,
} from "@acme/validators";

import type { ContentJurisdiction } from "./content-jurisdiction";
import { billIntroductionDate, toBillTimelineActions } from "./bill-actions";
import { CURRENT_BILL_HEADLINE } from "./bill-headline";
import { parseBillSponsor, sponsorRole } from "./bill-sponsor";
import { projectBillStatus } from "./bill-status";
import {
  billJurisdiction,
  displaySessionLabel,
  jurisdictionCode,
  officialSourceLabel,
  parseStateBillNumber,
} from "./content-jurisdiction";
import { courtSourceDate, governmentSourceDate } from "./content-source-date";
import { courtTimelineView } from "./court-timeline";
import { getFederalOfficialByName } from "./elected-officials";

export function billDescription(
  description: string | null | undefined,
  summary?: string | null,
): string {
  return clampBillDescription(description ?? summary ?? "");
}

/** The longest bill text the reader is sent whole. */
export const ORIGINAL_TEXT_MAX_CHARS = 300_000;

interface BillTextOutline {
  versionLabel: string;
  sections: { locator: string; heading: string | null }[];
}

/**
 * What the reader shows in place of a bill too long to send: a statement that
 * this is not the text, where the text is, and the bill's sections by name. A
 * cut-off beginning would read as the whole bill.
 */
export function oversizedBillNotice(input: {
  chars: number;
  officialUrl: string;
  outline?: BillTextOutline;
}): string {
  const size = `${input.chars.toLocaleString("en-US")} characters`;
  const lines = [
    input.outline
      ? `This bill is too long to show here: ${size} in ${input.outline.sections.length.toLocaleString("en-US")} sections (${input.outline.versionLabel}).`
      : `This bill is too long to show here: ${size}.`,
    `Read the complete official text: ${input.officialUrl}`,
  ];
  if (input.outline) {
    lines.push(
      "",
      "Sections of this bill:",
      ...input.outline.sections.map((section) =>
        section.heading
          ? `${section.locator}. ${section.heading}`
          : section.locator,
      ),
    );
  }
  return lines.join("\n");
}

/**
 * Where a person reads the bill's official text. congress.gov serves each
 * bill's text at `<bill url>/text`; the stored version URL is the raw XML the
 * scraper parses, which a browser shows as markup.
 */
export function officialTextUrl(billUrl: string): string {
  let host: string;
  try {
    host = new URL(billUrl).hostname;
  } catch {
    return billUrl;
  }
  return host === "congress.gov" || host.endsWith(".congress.gov")
    ? `${billUrl.replace(/\/+$/, "")}/text`
    : billUrl;
}

async function billTextSource(textVersionId: string | null) {
  if (!textVersionId) return null;
  const [version] = await db
    .select({
      code: BillTextVersion.code,
      label: BillTextVersion.label,
      url: BillTextVersion.url,
      versionDate: BillTextVersion.versionDate,
    })
    .from(BillTextVersion)
    .where(eq(BillTextVersion.id, textVersionId))
    .limit(1);
  return version ? billTextProvenance(version) : null;
}

/** A bill's text as the reader receives it: whole, or the notice above. */
async function billOriginalContent(bill: {
  fullText: string | null;
  fullTextChars: number;
  textVersionId: string | null;
  url: string;
}): Promise<string | null> {
  if (bill.fullTextChars <= ORIGINAL_TEXT_MAX_CHARS) return bill.fullText;
  if (!bill.textVersionId) {
    return oversizedBillNotice({
      chars: bill.fullTextChars,
      officialUrl: officialTextUrl(bill.url),
    });
  }
  const [[version], sections] = await Promise.all([
    db
      .select({ label: BillTextVersion.label })
      .from(BillTextVersion)
      .where(eq(BillTextVersion.id, bill.textVersionId)),
    db
      .select({
        locator: BillTextSection.locator,
        heading: BillTextSection.heading,
      })
      .from(BillTextSection)
      .where(eq(BillTextSection.versionId, bill.textVersionId))
      .orderBy(asc(BillTextSection.ordinal)),
  ]);
  return oversizedBillNotice({
    chars: bill.fullTextChars,
    officialUrl: officialTextUrl(bill.url),
    outline: version && { versionLabel: version.label, sections },
  });
}

interface ContentImageRef {
  id: string;
  type: "bill" | "government_content" | "court_case" | "general";
  thumbnailUrl?: string;
}

/**
 * The ready-made drawing each record's brief chose, for cards with no picture.
 * Cards must still load if this cannot be read.
 */
async function chosenVisuals(ids: string[]): Promise<Map<string, string>> {
  try {
    const rows = await db
      .select({
        contentType: ContentBrief.contentType,
        contentId: ContentBrief.contentId,
        visual: sql<string | null>`${ContentBrief.brief} ->> 'visual'`,
      })
      .from(ContentBrief)
      .where(inArray(ContentBrief.contentId, ids));
    return new Map(
      rows.flatMap((row) =>
        row.visual
          ? [[`${row.contentType}:${row.contentId}`, row.visual] as const]
          : [],
      ),
    );
  } catch (error) {
    console.error("Unable to read chosen drawings", error);
    return new Map();
  }
}

export async function attachContentImages<T extends ContentImageRef>(
  items: readonly T[],
  variant: "card" | "reader" = "card",
): Promise<(T & { imageUri?: string; visual?: string })[]> {
  if (items.length === 0) return [];

  const governmentIds = items
    .filter((item) => item.type === "government_content")
    .map((item) => item.id);
  const [rows, executiveOrders] = await Promise.all([
    db
      .select({
        contentType: ContentImage.contentType,
        contentId: ContentImage.contentId,
        storagePath: ContentImage.storagePath,
      })
      .from(ContentImage)
      .where(
        inArray(
          ContentImage.contentId,
          items.map((item) => item.id),
        ),
      ),
    governmentIds.length > 0
      ? db
          .select({ id: GovernmentContent.id })
          .from(GovernmentContent)
          .where(
            and(
              inArray(GovernmentContent.id, governmentIds),
              eq(GovernmentContent.type, "Executive Order"),
            ),
          )
      : Promise.resolve([]),
  ]);
  const visuals = await chosenVisuals(items.map((item) => item.id));
  const executiveOrderIds = new Set(executiveOrders.map((item) => item.id));
  const pathByContent = new Map(
    rows.map((row) => [`${row.contentType}:${row.contentId}`, row.storagePath]),
  );

  return items.map((item) => ({
    ...item,
    visual: visuals.get(`${item.type}:${item.id}`),
    imageUri: resolveContentImageUrl(
      item.thumbnailUrl,
      pathByContent.get(`${item.type}:${item.id}`),
      undefined,
      item.type === "government_content" && executiveOrderIds.has(item.id)
        ? EXECUTIVE_ORDER_FALLBACK_IMAGE_URL
        : undefined,
      variant,
    ),
  }));
}

// Look up cached dual-lens perspectives for a content item. Returns null when
// none have been generated yet; the client omits the panel until analysis exists.
async function getLensData(
  contentId: string,
  contentType: "bill" | "government_content" | "court_case",
) {
  const [lens] = await db
    .select({ lensData: ContentLens.lensData })
    .from(ContentLens)
    .where(
      and(
        eq(ContentLens.contentId, contentId),
        eq(ContentLens.contentType, contentType),
      ),
    )
    .limit(1);
  return lens?.lensData ?? null;
}

// Look up the cached structured brief for a content item. Rows written by an
// older shipped shapes are normalized here, so the client can treat a present
// brief as renderable while the scraper refreshes stale rows independently.
// Court briefs have a separate projection and never enter the bill parser.
async function getBrief(
  contentId: string,
  contentType: "bill" | "government_content" | "court_case",
  translationOnly = false,
) {
  const [row] = await db
    .select({ id: ContentBrief.id, brief: ContentBrief.brief })
    .from(ContentBrief)
    .where(
      and(
        eq(ContentBrief.contentId, contentId),
        eq(ContentBrief.contentType, contentType),
      ),
    )
    .limit(1);
  if (!row) return null;
  const parsed = parseBillBriefRecord(row.brief);
  if (!parsed) return null;
  if (translationOnly) return parsed;

  // Change artwork is stored per change rather than inside the brief JSON, so
  // it is attached here. A change with no row, or a row deliberately recorded
  // without bytes, simply has no image — the card renders fine without one.
  const art = await db
    .select({
      changeIndex: BriefChangeImage.changeIndex,
      imageData: BriefChangeImage.imageData,
      imageMimeType: BriefChangeImage.imageMimeType,
    })
    .from(BriefChangeImage)
    .where(eq(BriefChangeImage.contentBriefId, row.id));

  const uriByIndex = new Map(
    art.flatMap((item) =>
      item.imageData && item.imageMimeType
        ? [
            [
              item.changeIndex,
              `data:${item.imageMimeType};base64,${item.imageData.toString("base64")}`,
            ] as const,
          ]
        : [],
    ),
  );
  if (uriByIndex.size === 0) return parsed;

  return {
    ...parsed,
    changes: parsed.changes.map((change, index) => {
      const imageUri = uriByIndex.get(index);
      return imageUri ? { ...change, imageUri } : change;
    }),
  };
}

/**
 * The reader payload for one content item. Shared by `getById` and
 * `getTranslation`, which overlays translated prose on this English record.
 */
export async function loadContentDetail(input: {
  id: string;
  supportsMassachusetts?: boolean;
  translationOnly?: boolean;
}) {
  const decorate = input.translationOnly
    ? <T extends ContentImageRef>(
        items: readonly T[],
      ): Promise<(T & { imageUri?: string })[]> => Promise.resolve([...items])
    : <T extends ContentImageRef>(items: readonly T[]) =>
        attachContentImages(items, "reader");
  // Try to find in bills
  const bill = await db
    .select({
      id: Bill.id,
      title: Bill.title,
      headline: CURRENT_BILL_HEADLINE,
      billNumber: Bill.billNumber,
      sourceWebsite: Bill.sourceWebsite,
      sponsor: Bill.sponsor,
      chamber: Bill.chamber,
      introducedDate: Bill.introducedDate,
      actions: Bill.actions,
      status: Bill.status,
      createdAt: Bill.createdAt,
      updatedAt: Bill.updatedAt,
      description: Bill.description,
      summary: Bill.summary,
      aiGeneratedArticle: Bill.aiGeneratedArticle,
      // One character past the limit is never served; it only keeps a
      // multi-megabyte bill from crossing the wire to be measured.
      fullText: sql<
        string | null
      >`left(${Bill.fullText}, ${ORIGINAL_TEXT_MAX_CHARS})`,
      fullTextChars: sql<number>`coalesce(length(${Bill.fullText}), 0)::int`,
      textVersionId: Bill.textVersionId,
      thumbnailUrl: Bill.thumbnailUrl,
      url: Bill.url,
    })
    .from(Bill)
    .where(eq(Bill.id, input.id))
    .limit(1);
  if (bill[0]) {
    const b = bill[0];
    const jurisdiction = billJurisdiction(b.sourceWebsite, b.billNumber);
    if (jurisdiction === "ma" && !input.supportsMassachusetts)
      throw new TRPCError({ code: "NOT_FOUND" });
    const stateIdentity = parseStateBillNumber(b.billNumber);
    const sponsorIdentity = b.sponsor
      ? parseBillSponsor(b.sponsor, jurisdiction)
      : undefined;
    // The people export is a network fetch, so run it alongside the other
    // per-bill lookups and treat a miss as "no headshot" rather than an
    // error — the card falls back to initials.
    const [official, lensData, brief, originalContent, text] =
      await Promise.all([
        !input.translationOnly && sponsorIdentity && jurisdiction === "federal"
          ? getFederalOfficialByName(
              sponsorIdentity.name,
              b.chamber,
              sponsorIdentity.state,
            ).catch(() => undefined)
          : undefined,
        getLensData(b.id, "bill"),
        getBrief(b.id, "bill", input.translationOnly),
        billOriginalContent(b),
        billTextSource(b.textVersionId),
      ]);
    const timelineActions = toBillTimelineActions(b.actions ?? []);
    const explanation = billExplanation({
      hasBrief: !!brief,
      hasArticle: !!b.aiGeneratedArticle,
      description: billDescription(b.description, b.summary),
      actions: timelineActions,
      text: b.fullText,
    });
    const pending = explanation.state === "pending";
    const sponsor = sponsorIdentity
      ? {
          ...sponsorIdentity,
          role: sponsorRole(b.chamber, jurisdiction),
          imageUrl: official?.image,
        }
      : undefined;
    const introducedDate = billIntroductionDate({
      jurisdiction,
      introducedDate: b.introducedDate,
      actions: b.actions,
    });
    const [result] = await decorate([
      {
        id: b.id,
        title: b.title,
        introducedDate,
        sourceDate: introducedDate
          ? {
              kind: "introduced" as const,
              date: introducedDate,
              timeZone: "UTC",
            }
          : null,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt ?? b.createdAt,
        description: billDescription(b.description, b.summary),
        type: "bill" as const,
        isAIGenerated: !pending && !!b.aiGeneratedArticle,
        thumbnailUrl: b.thumbnailUrl ?? undefined,
        billNumber: b.billNumber,
        jurisdiction,
        jurisdictionCode: jurisdictionCode(jurisdiction),
        sessionLabel: displaySessionLabel(
          jurisdiction,
          stateIdentity?.sessionLabel,
        ),
        sourceLabel: officialSourceLabel(jurisdiction, b.sourceWebsite),
        sponsor,
        articleContent: pending
          ? pendingPlainText(explanation, b.url, b.billNumber)
          : (b.aiGeneratedArticle ?? originalContent ?? "No content available"),
        originalContent: originalContent ?? "Full text not available",
        url: b.url,
        actions: timelineActions,
        text,
        explanation,
        status: projectBillStatus(b),
        lensData,
        // Most briefs predate their own headline and would lead the page with
        // the official title; the bill's list headline reads better there.
        brief:
          brief && !brief.headline && b.headline
            ? { ...brief, headline: b.headline }
            : brief,
      },
    ]);
    if (!result) throw new Error(`Failed to decorate bill ${b.id}`);
    return result;
  }

  // Try to find in government content
  const content = await db
    .select({
      id: GovernmentContent.id,
      title: GovernmentContent.title,
      type: GovernmentContent.type,
      publishedDate: GovernmentContent.publishedDate,
      source: GovernmentContent.source,
      createdAt: GovernmentContent.createdAt,
      updatedAt: GovernmentContent.updatedAt,
      description: GovernmentContent.description,
      aiGeneratedArticle: GovernmentContent.aiGeneratedArticle,
      fullText: GovernmentContent.fullText,
      thumbnailUrl: GovernmentContent.thumbnailUrl,
      url: GovernmentContent.url,
      federalRegisterUrl: GovernmentContent.federalRegisterUrl,
    })
    .from(GovernmentContent)
    .where(eq(GovernmentContent.id, input.id))
    .limit(1);
  if (content[0]) {
    const c = content[0];
    const [result] = await decorate([
      {
        id: c.id,
        title: c.title,
        sourceDate: governmentSourceDate(c),
        createdAt: c.createdAt,
        updatedAt: c.updatedAt ?? c.createdAt,
        description: c.description ?? "",
        type: "government_content" as const,
        governmentContentType: c.type,
        isAIGenerated: !!c.aiGeneratedArticle,
        thumbnailUrl: c.thumbnailUrl ?? undefined,
        billNumber: undefined,
        articleContent:
          c.aiGeneratedArticle ?? c.fullText ?? "No content available",
        originalContent: c.fullText ?? "Full text not available",
        url: c.url,
        officialUrl: c.federalRegisterUrl ?? undefined,
        lensData: await getLensData(c.id, "government_content"),
      },
    ]);
    if (!result) {
      throw new Error(`Failed to decorate government content ${c.id}`);
    }
    return result;
  }

  // Try to find in court cases
  const courtCase = await db
    .select({
      id: CourtCase.id,
      title: CourtCase.title,
      filedDate: CourtCase.filedDate,
      createdAt: CourtCase.createdAt,
      updatedAt: CourtCase.updatedAt,
      description: CourtCase.description,
      aiGeneratedArticle: CourtCase.aiGeneratedArticle,
      fullText: CourtCase.fullText,
      thumbnailUrl: CourtCase.thumbnailUrl,
      url: CourtCase.url,
      court: CourtCase.court,
      caseNumber: CourtCase.caseNumber,
      sourceKind: CourtCase.sourceKind,
      timeline: CourtCase.timeline,
      contentHash: CourtCase.contentHash,
    })
    .from(CourtCase)
    .where(eq(CourtCase.id, input.id))
    .limit(1);
  if (courtCase[0]) {
    const c = courtCase[0];
    const [briefRows, lensData] = await Promise.all([
      db
        .select({
          contentHash: ContentBrief.contentHash,
          brief: ContentBrief.brief,
        })
        .from(ContentBrief)
        .where(
          and(
            eq(ContentBrief.contentId, c.id),
            eq(ContentBrief.contentType, "court_case"),
          ),
        )
        .limit(1),
      getLensData(c.id, "court_case"),
    ]);
    const [storedBrief] = briefRows;
    const courtBrief =
      storedBrief?.contentHash === c.contentHash
        ? parseCourtBriefRecord(storedBrief.brief, c.contentHash)
        : null;
    const [result] = await decorate([
      {
        id: c.id,
        title: c.title,
        sourceDate: courtSourceDate(c),
        createdAt: c.createdAt,
        updatedAt: c.updatedAt ?? c.createdAt,
        description: c.description ?? "",
        type: "court_case" as const,
        isAIGenerated: !!courtBrief || !!c.aiGeneratedArticle,
        thumbnailUrl: c.thumbnailUrl ?? undefined,
        billNumber: undefined,
        articleContent:
          c.aiGeneratedArticle ?? c.fullText ?? "No content available",
        originalContent: c.fullText ?? "Full text not available",
        url: c.url,
        courtBrief,
        courtTimeline: courtTimelineView(c),
        lensData,
        jurisdiction: courtJurisdiction(c.url),
        jurisdictionCode: jurisdictionCode(courtJurisdiction(c.url)),
      },
    ]);
    if (!result) throw new Error(`Failed to decorate court case ${c.id}`);
    return result;
  }

  // A typed code rather than a bare Error: the public share page turns
  // this one case into a 404 and has to let every other failure through
  // to the logs, which it cannot do if they all look alike.
  throw new TRPCError({
    code: "NOT_FOUND",
    message: `Content with id ${input.id} not found`,
  });
}

export const courtJurisdiction = (url: string): ContentJurisdiction =>
  url.startsWith("https://ecourtrecords.org/us/massachusetts/")
    ? "ma"
    : "federal";
