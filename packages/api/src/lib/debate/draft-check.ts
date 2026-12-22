import { createHash } from "node:crypto";

import type { FlagReason, PostFlag, PostKind } from "@acme/validators";
import { and, eq } from "@acme/db";
import { db } from "@acme/db/client";
import { DebateDraftCheck } from "@acme/db/schema";

import type { AdvisoryModel, CheckDraft, DraftVerdict } from "./ai";
import { debateError } from "./rules";
import { trySpendAiCall } from "./store";

/**
 * Bump when the prompt or model changes what a verdict means, so a draft
 * checked before is checked again rather than answered from the old verdict.
 */
const CHECK_VERSION = 1;

/** How long a post waits on a check the composer never ran before posting anyway. */
export const POST_CHECK_TIMEOUT_MS = 10_000;

/**
 * Fresh checks a writer's posts may start per hour. Past it a post is refused
 * rather than sent unchecked, which would make the cap a way around the flag.
 */
export const POST_CHECK_HOURLY_CAP = 120;

/** Identifies one draft for its stored verdict. */
export interface DraftKey {
  debateId: string;
  verb: PostKind;
  targetPostId?: string;
  targetStepId?: string;
  quote?: string;
  body: string;
  /** A new argument's own steps, as text. */
  argumentSteps?: string[];
}

export function draftHash(key: DraftKey): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        CHECK_VERSION,
        key.debateId,
        key.verb,
        key.targetPostId ?? null,
        key.targetStepId ?? null,
        key.quote ?? null,
        key.body.trim(),
        key.argumentSteps?.map((step) => step.trim()) ?? [],
      ]),
    )
    .digest("hex");
}

export async function storedVerdict(
  userId: string,
  hash: string,
): Promise<DraftVerdict | null> {
  const [row] = await db
    .select()
    .from(DebateDraftCheck)
    .where(
      and(
        eq(DebateDraftCheck.userId, userId),
        eq(DebateDraftCheck.draftHash, hash),
      ),
    );
  if (!row) return null;
  return {
    flag:
      row.fallacy && row.line ? { fallacy: row.fallacy, line: row.line } : null,
    moveToStep: row.moveToStep,
  };
}

export async function recordVerdict(
  userId: string,
  hash: string,
  verdict: DraftVerdict,
) {
  const values = {
    fallacy: verdict.flag?.fallacy ?? null,
    line: verdict.flag?.line ?? null,
    moveToStep: verdict.moveToStep,
    checkedAt: new Date(),
  };
  await db
    .insert(DebateDraftCheck)
    .values({ userId, draftHash: hash, ...values })
    .onConflictDoUpdate({
      target: [DebateDraftCheck.userId, DebateDraftCheck.draftHash],
      set: values,
    });
}

async function within<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`check timed out after ${ms} ms`)),
      ms,
    );
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

export interface DraftGate {
  advisory: AdvisoryModel | null;
  timeoutMs?: number;
}

/**
 * The flag a post stores. A flagged draft posts only with a reason naming
 * that same flag, else FLAGGED. With no model, or a check that fails or
 * times out, the post goes through unflagged.
 */
export async function flagForPost(
  key: DraftKey,
  writer: { userId: string },
  reason: FlagReason | undefined,
  gate: DraftGate,
  draft: () => CheckDraft,
): Promise<PostFlag | null> {
  if (!gate.advisory) return null;
  const hash = draftHash(key);
  let verdict = await storedVerdict(writer.userId, hash);
  if (!verdict) {
    if (
      !(await trySpendAiCall(
        writer.userId,
        "post_check",
        POST_CHECK_HOURLY_CAP,
      ))
    )
      throw debateError("CHECK_CAP");
    const work = gate.advisory.check(draft());
    try {
      verdict = await within(work, gate.timeoutMs ?? POST_CHECK_TIMEOUT_MS);
    } catch (error) {
      console.warn("[debate] post check skipped", error);
      // A late answer is kept, so posting the same words again costs no call.
      void work
        .then((late) => recordVerdict(writer.userId, hash, late))
        .catch(() => undefined);
      return null;
    }
    await recordVerdict(writer.userId, hash, verdict).catch((error: unknown) =>
      console.warn("[debate] verdict not stored", error),
    );
  }
  const { flag } = verdict;
  if (!flag) return null;
  if (reason?.fallacy !== flag.fallacy) throw debateError("FLAGGED");
  return { ...flag, reason: reason.reason };
}
