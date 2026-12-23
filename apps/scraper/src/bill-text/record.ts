import { CONGRESSIONAL_RECORD_VERSION_CODE } from "@acme/validators";

import type { BillIdentity, BillSource } from "./types";
import { fetchWithRetry, isNotFound } from "../utils/fetch.js";
import { createLogger } from "../utils/log.js";
import { parseFlatText } from "./parse";

const logger = createLogger("bill-text");

const GOVINFO_API = "https://api.govinfo.gov";

declare const pointerBrand: unique symbol;

export type RecordTextPointer = string & {
  readonly [pointerBrand]: "RecordTextPointer";
};

const POINTER = /^(CREC-(\d{4}-\d{2}-\d{2}))-pt\d+-Pg([A-Z]\d+)(?:-\d+)?$/;

export function restoreRecordTextPointer(
  stored: string,
): RecordTextPointer | null {
  return POINTER.test(stored) ? (stored as RecordTextPointer) : null;
}

export interface RecordTarget {
  bill: BillIdentity & { congress: number };
  chamber: "House" | "Senate";
}

export interface GranuleSummary {
  granuleId: string;
  granuleClass?: string;
  subGranuleClass?: string;
  references?: {
    contents?: { congress?: string; type?: string; number?: string }[];
  }[];
}

export function mayPrintMeasureText(
  summary: GranuleSummary,
  target: RecordTarget,
): boolean {
  if (summary.granuleClass !== target.chamber.toUpperCase()) return false;
  // GovInfo's ALLOTHER proceedings granule on a measure carries its
  // references and title too.
  if (!summary.subGranuleClass || summary.subGranuleClass === "ALLOTHER") {
    return false;
  }
  const { bill } = target;
  return (summary.references ?? []).some((reference) =>
    (reference.contents ?? []).some(
      (measure) =>
        Number(measure.congress) === bill.congress &&
        measure.type?.toLowerCase() === bill.billType.toLowerCase() &&
        measure.number === bill.billNumber,
    ),
  );
}

const DESIGNATION: Record<string, string> = {
  hr: String.raw`H\.\s*R\.`,
  s: String.raw`S\.`,
  hjres: String.raw`H\.\s*J\.\s*Res\.`,
  sjres: String.raw`S\.\s*J\.\s*Res\.`,
  hconres: String.raw`H\.\s*Con\.\s*Res\.`,
  sconres: String.raw`S\.\s*Con\.\s*Res\.`,
  hres: String.raw`H\.\s*Res\.`,
  sres: String.raw`S\.\s*Res\.`,
};

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

/**
 * The Record prints a submitted measure as its designation alone on a line
 * ("S. Res. 1011"), then the text, then a rule of underscores.
 */
export function extractMeasureText(
  granuleHtml: string,
  bill: Pick<BillIdentity, "billType" | "billNumber">,
): string | null {
  const designation = DESIGNATION[bill.billType.toLowerCase()];
  const pre = /<pre>([\s\S]*)<\/pre>/i.exec(granuleHtml)?.[1];
  if (!designation || pre === undefined) return null;

  const lines = pre
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity]!)
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((line) => !/^\s*\[\[?Page [A-Z]\d+\]\]?\s*$/.test(line))
    .map((line) => line.trimEnd());

  const isDesignation = new RegExp(
    String.raw`^\s*${designation}\s*${bill.billNumber}\s*$`,
    "i",
  );
  const starts = lines.flatMap((line, index) =>
    isDesignation.test(line) ? [index] : [],
  );
  if (starts.length !== 1) return null;
  const start = starts[0]! + 1;
  const length = lines
    .slice(start)
    .findIndex((line) => /^\s*_{5,}$/.test(line));
  if (length === -1) return null;

  const body = lines.slice(start, start + length);
  while (body[0] === "") body.shift();
  while (body.at(-1) === "") body.pop();
  if (!/^\s*(?:Resolved|Whereas|Be it enacted)\b/.test(body[0] ?? "")) {
    return null;
  }

  const indent = Math.min(
    ...body.filter(Boolean).map((line) => /^ */.exec(line)![0].length),
  );
  return body.map((line) => line.slice(indent)).join("\n");
}

async function govinfo(path: string): Promise<Response> {
  const key = process.env.CONGRESS_API_KEY;
  if (!key) throw new Error("CONGRESS_API_KEY is not set");
  const url = new URL(`${GOVINFO_API}${path}`);
  // GovInfo and Congress.gov both take an api.data.gov key.
  url.searchParams.set("api_key", key);
  return fetchWithRetry(url.toString());
}

const granulePath = (pointer: string) =>
  `/packages/${POINTER.exec(pointer)![1]}/granules/${pointer}`;

interface GranuleListing {
  nextPage?: string | null;
  granules?: { granuleId: string; granuleClass?: string; title?: string }[];
}

async function listGranules(
  day: string,
): Promise<NonNullable<GranuleListing["granules"]> | undefined> {
  const granules: NonNullable<GranuleListing["granules"]> = [];
  let path: string | null =
    `/packages/CREC-${day}/granules?pageSize=1000&offsetMark=*`;
  try {
    while (path) {
      const page = (await (await govinfo(path)).json()) as GranuleListing;
      granules.push(...(page.granules ?? []));
      path = page.nextPage ? page.nextPage.replace(GOVINFO_API, "") : null;
    }
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
  // An unpublished day answers 200 with no granules.
  return granules.length > 0 ? granules : undefined;
}

const SUMMARIES_AT_ONCE = 6;

/**
 * GovInfo's granule listing does not say what a granule refers to, so each
 * granule's summary is read.
 */
export async function locateRecordTexts(
  day: string,
  targets: readonly RecordTarget[],
): Promise<(RecordTextPointer | null)[] | undefined> {
  const listing = await listGranules(day);
  if (!listing) return undefined;

  const chambers = new Set(
    targets.map((target) => target.chamber.toUpperCase()),
  );
  const numbers = targets.map(
    (target) => new RegExp(String.raw`\b${target.bill.billNumber}\b`),
  );
  const namesATarget = (title: string | undefined) =>
    numbers.some((number) => number.test(title ?? ""));
  const granules = listing
    .filter((granule) => chambers.has(granule.granuleClass ?? ""))
    .sort(
      (a, b) => Number(namesATarget(b.title)) - Number(namesATarget(a.title)),
    );

  const found: (RecordTextPointer | null)[] = targets.map(() => null);
  for (let i = 0; i < granules.length; i += SUMMARIES_AT_ONCE) {
    if (found.every(Boolean)) break;
    const summaries = await Promise.all(
      granules
        .slice(i, i + SUMMARIES_AT_ONCE)
        .map(
          async ({ granuleId }) =>
            (await (
              await govinfo(
                `/packages/CREC-${day}/granules/${granuleId}/summary`,
              )
            ).json()) as GranuleSummary,
        ),
    );
    for (const summary of summaries) {
      for (const [index, target] of targets.entries()) {
        if (found[index] || !mayPrintMeasureText(summary, target)) continue;
        if (!POINTER.test(summary.granuleId)) continue;
        const html = await (
          await govinfo(`${granulePath(summary.granuleId)}/htm`)
        ).text();
        if (extractMeasureText(html, target.bill) !== null) {
          found[index] = summary.granuleId as RecordTextPointer;
        }
      }
    }
  }
  return found;
}

function recordLabel(pointer: RecordTextPointer): {
  label: string;
  date: string;
  url: string;
} {
  const [, packageId, date, page] = POINTER.exec(pointer)!;
  const printed = new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  return {
    label: `Congressional Record, ${printed}, page ${page}`,
    date: date!,
    url: `https://www.govinfo.gov/app/details/${packageId}/${pointer}`,
  };
}

export function recordSource(
  text: string,
  bill: BillIdentity,
  pointer: RecordTextPointer,
): BillSource {
  return parseFlatText(text, {
    bill,
    version: {
      code: CONGRESSIONAL_RECORD_VERSION_CODE,
      ...recordLabel(pointer),
    },
  });
}

export async function fetchRecordSource(
  bill: BillIdentity,
  pointer: RecordTextPointer,
): Promise<BillSource | undefined> {
  const html = await (await govinfo(`${granulePath(pointer)}/htm`)).text();
  const text = extractMeasureText(html, bill);
  if (text === null) {
    logger.warn(`${pointer}: the measure text could not be read back`);
    return undefined;
  }
  return recordSource(text, bill, pointer);
}
