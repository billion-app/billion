/**
 * The files behind a quoted source: screenshots people upload, and the page
 * copies Billion saved. Anyone may open either from the post that cites it,
 * so a reader can see exactly what a quote was checked against (P4).
 */
import { z } from "zod/v4";

import { and, count, eq, gt, sql } from "@acme/db";
import { db } from "@acme/db/client";
import { DebateScreenshot, DebateSourceSnapshot } from "@acme/db/schema";

import { debateError } from "./rules";
import { lock } from "./store";

/** The app sends a JPEG at most 1600px on its long side, well under this. */
export const MAX_SCREENSHOT_BYTES = 1_500_000;
export const SCREENSHOTS_PER_HOUR = 20;
export const SCREENSHOTS_PER_DAY = 60;

const SIGNATURES = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
} as const;

export const uploadScreenshotInputSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png"]),
  /** Base64 of the image bytes. */
  data: z
    .string()
    .min(1)
    .max(Math.ceil(MAX_SCREENSHOT_BYTES / 3) * 4),
});

export async function uploadScreenshot(
  input: z.infer<typeof uploadScreenshotInputSchema>,
  ownerId: string,
): Promise<{ id: string }> {
  const bytes = Buffer.from(input.data, "base64");
  if (bytes.byteLength > MAX_SCREENSHOT_BYTES)
    throw debateError("SCREENSHOT_TOO_LARGE");
  const signature = SIGNATURES[input.contentType];
  if (!signature.every((byte, i) => bytes[i] === byte))
    throw debateError("SCREENSHOT_INVALID");
  return db.transaction(async (tx) => {
    await lock(tx, `debate-screenshot:${ownerId}`);
    const since = (interval: string) =>
      tx
        .select({ n: count() })
        .from(DebateScreenshot)
        .where(
          and(
            eq(DebateScreenshot.ownerId, ownerId),
            gt(DebateScreenshot.createdAt, sql`now() - ${interval}::interval`),
          ),
        );
    const [hour] = await since("1 hour");
    const [day] = await since("1 day");
    if (
      (hour?.n ?? 0) >= SCREENSHOTS_PER_HOUR ||
      (day?.n ?? 0) >= SCREENSHOTS_PER_DAY
    )
      throw debateError("SCREENSHOT_CAP");
    const [row] = await tx
      .insert(DebateScreenshot)
      .values({
        ownerId,
        contentType: input.contentType,
        byteSize: bytes.byteLength,
        data: bytes,
      })
      .returning({ id: DebateScreenshot.id });
    if (!row) throw new Error("screenshot insert returned nothing");
    return { id: row.id };
  });
}

const uuid = z.uuid();

export async function readScreenshot(id: string) {
  if (!uuid.safeParse(id).success) return null;
  const [row] = await db
    .select({
      contentType: DebateScreenshot.contentType,
      data: DebateScreenshot.data,
    })
    .from(DebateScreenshot)
    .where(eq(DebateScreenshot.id, id));
  return row ?? null;
}

/** A saved copy Billion read. Pages it couldn't read have no copy to show. */
export async function readSnapshot(id: string) {
  if (!uuid.safeParse(id).success) return null;
  const [row] = await db
    .select({
      url: DebateSourceSnapshot.url,
      finalUrl: DebateSourceSnapshot.finalUrl,
      fetchedAt: DebateSourceSnapshot.fetchedAt,
      text: DebateSourceSnapshot.text,
    })
    .from(DebateSourceSnapshot)
    .where(
      and(
        eq(DebateSourceSnapshot.id, id),
        eq(DebateSourceSnapshot.status, "read"),
      ),
    );
  return row?.text ? { ...row, text: row.text } : null;
}
