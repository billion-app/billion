import { and, asc, eq } from "@acme/db";
import { db } from "@acme/db/client";
import { Bill, BillTextSection, BillTextVersion } from "@acme/db/schema";

import type {
  BillIdentity,
  BillSection,
  BillSource,
  ContainerRef,
  SectionKey,
  Sha256,
} from "./types";

type Executor = Pick<typeof db, "transaction">;

/** Rows per insert. A section row binds 11 parameters and Postgres allows 65,535. */
const SECTION_INSERT_CHUNK = 200;

const CONTAINER_NAME: Record<ContainerRef["kind"], string> = {
  division: "Division",
  title: "Title",
  subtitle: "Subtitle",
  part: "Part",
  subpart: "Subpart",
  chapter: "Chapter",
  subchapter: "Subchapter",
};

const containerLine = (ref: ContainerRef) =>
  [`${CONTAINER_NAME[ref.kind]} ${ref.enum ?? ""}`.trim(), ref.heading]
    .filter(Boolean)
    .join("—");

const sameContainer = (a: ContainerRef | undefined, b: ContainerRef) =>
  a?.kind === b.kind && a.enum === b.enum && a.heading === b.heading;

/**
 * The whole bill as one string: every section in order under its locator and
 * heading, with each division or title named where it opens. Complete at any
 * size.
 */
export function renderFullText(source: BillSource): string {
  // A flat source is one unit with no structure to label.
  if (source.structure === "flat") {
    return source.sections.map((section) => section.text).join("\n\n");
  }

  const blocks: string[] = [];
  let open: readonly ContainerRef[] = [];
  for (const section of source.sections) {
    const firstNew = section.path.findIndex(
      (ref, depth) => !sameContainer(open[depth], ref),
    );
    if (firstNew !== -1) {
      blocks.push(section.path.slice(firstNew).map(containerLine).join("\n"));
    }
    open = section.path;

    const title = section.heading
      ? `${section.locator}. ${section.heading}`
      : section.locator;
    blocks.push(`${title}\n${section.text}`);
  }
  return blocks.join("\n\n");
}

/**
 * The identity a `Bill` row implies: "H.R. 8800" is type "hr", number "8800".
 * `loadBillSource` rebuilds `BillSource.bill` with this, so a source built for
 * a stored bill uses it too.
 */
export function billIdentity(
  displayNumber: string,
  congress: number | null,
): BillIdentity {
  const match = /^(.*?)[.\s]*(\d+)$/.exec(displayNumber.trim());
  if (!match) return { congress, billType: "", billNumber: displayNumber };
  return {
    congress,
    billType: match[1]!.replace(/[.\s]/g, "").toLowerCase(),
    billNumber: match[2]!,
  };
}

/**
 * Store `source` as the bill's current text: its version row, its sections,
 * `Bill.fullText` and `Bill.textVersionId`, all or nothing. The only writer of
 * those. Writing the same text again changes nothing.
 */
export async function writeBillText(
  executor: Executor,
  billId: string,
  source: BillSource,
): Promise<{ changed: boolean }> {
  return executor.transaction(async (tx) => {
    const [bill] = await tx
      .select({ textVersionId: Bill.textVersionId })
      .from(Bill)
      .where(eq(Bill.id, billId))
      .for("update");
    if (!bill) throw new Error(`writeBillText: no bill ${billId}`);

    const [stored] = await tx
      .select({ id: BillTextVersion.id, textHash: BillTextVersion.textHash })
      .from(BillTextVersion)
      .where(
        and(
          eq(BillTextVersion.billId, billId),
          eq(BillTextVersion.code, source.version.code),
        ),
      );
    if (
      stored?.textHash === source.textHash &&
      stored.id === bill.textVersionId
    ) {
      return { changed: false };
    }

    const versionFields = {
      label: source.version.label,
      versionDate: source.version.date,
      url: source.version.url,
      structure: source.structure,
      textHash: source.textHash,
      sectionCount: source.sections.length,
      charCount: source.charCount,
    };
    const [version] = await tx
      .insert(BillTextVersion)
      .values({ billId, code: source.version.code, ...versionFields })
      .onConflictDoUpdate({
        target: [BillTextVersion.billId, BillTextVersion.code],
        set: { ...versionFields, fetchedAt: new Date() },
      })
      .returning({ id: BillTextVersion.id });
    const versionId = version!.id;

    if (stored?.textHash !== source.textHash) {
      await tx
        .delete(BillTextSection)
        .where(eq(BillTextSection.versionId, versionId));
      for (let i = 0; i < source.sections.length; i += SECTION_INSERT_CHUNK) {
        await tx.insert(BillTextSection).values(
          source.sections.slice(i, i + SECTION_INSERT_CHUNK).map((section) => ({
            versionId,
            ordinal: section.ordinal,
            key: section.key,
            kind: section.kind,
            path: [...section.path],
            enum: section.enum,
            heading: section.heading,
            locator: section.locator,
            text: section.text,
            textHash: section.textHash,
            anchors: [...section.anchors],
          })),
        );
      }
    }

    await tx
      .update(Bill)
      .set({ fullText: renderFullText(source), textVersionId: versionId })
      .where(eq(Bill.id, billId));
    return { changed: true };
  });
}

/** The bill's current text as stored, or null for a bill with no sections yet. */
export async function loadBillSource(
  billId: string,
): Promise<BillSource | null> {
  const [row] = await db
    .select({
      billNumber: Bill.billNumber,
      congress: Bill.congress,
      version: BillTextVersion,
    })
    .from(Bill)
    .innerJoin(BillTextVersion, eq(BillTextVersion.id, Bill.textVersionId))
    .where(eq(Bill.id, billId));
  if (!row) return null;

  const rows = await db
    .select()
    .from(BillTextSection)
    .where(eq(BillTextSection.versionId, row.version.id))
    .orderBy(asc(BillTextSection.ordinal));
  const sections = rows.map(
    (section): BillSection => ({
      key: section.key as SectionKey,
      kind: section.kind,
      ordinal: section.ordinal,
      path: section.path,
      enum: section.enum,
      heading: section.heading,
      locator: section.locator,
      text: section.text,
      textHash: section.textHash as Sha256,
      anchors: section.anchors,
    }),
  );

  return {
    bill: billIdentity(row.billNumber, row.congress),
    version: {
      code: row.version.code,
      label: row.version.label,
      date: row.version.versionDate,
      url: row.version.url,
    },
    structure: row.version.structure,
    sections,
    textHash: row.version.textHash as Sha256,
    charCount: row.version.charCount,
  };
}
