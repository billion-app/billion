import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import type {
  FlagAnswer,
  FlagProblem,
  PostFlag,
  PostKind,
  ShownVerdict,
} from "@acme/validators";
import { and, eq } from "@acme/db";
import { db } from "@acme/db/client";
import { DebateDraftCheck } from "@acme/db/schema";
import { sameProblem } from "@acme/validators";

import type { AdvisoryModel, CheckDraft, DraftVerdict } from "./ai";
import { debateError } from "./rules";
import { trySpendAiCall } from "./store";

/**
 * Bump when the prompt or model changes what a verdict means, so a draft
 * checked before is checked again rather than answered from the old verdict.
 */
const CHECK_VERSION = 3;

/**
 * How long a post waits on a check the composer never ran before posting
 * anyway. A check takes about 7 seconds, and one sent right after typing
 * queues behind the composer's own.
 */
export const POST_CHECK_TIMEOUT_MS = 20_000;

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
  return { problems: row.problems, moveToStep: row.moveToStep };
}

export async function recordVerdict(
  userId: string,
  hash: string,
  verdict: DraftVerdict,
) {
  const values = {
    problems: verdict.problems,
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

/** Without the secret anyone could seal an empty verdict for their own draft. */
function sealSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production")
    throw new Error("BETTER_AUTH_SECRET is required to seal draft verdicts");
  return "development-only";
}

/** Binds the problems a writer was shown to that writer and those exact words. */
export function sealVerdict(
  userId: string,
  hash: string,
  problems: readonly FlagProblem[],
): string {
  return createHmac("sha256", `debate-verdict:${sealSecret()}`)
    .update(
      JSON.stringify([
        userId,
        hash,
        problems.map((p) => [p.fallacy, p.words, p.line]),
      ]),
    )
    .digest("base64url");
}

function openSeal(
  userId: string,
  hash: string,
  shown: ShownVerdict,
): DraftVerdict | null {
  const expected = Buffer.from(sealVerdict(userId, hash, shown.problems));
  const given = Buffer.from(shown.seal);
  if (given.length !== expected.length || !timingSafeEqual(given, expected))
    return null;
  return { problems: shown.problems, moveToStep: null };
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

export async function flagsForPost(
  key: DraftKey,
  writer: { userId: string },
  answers: FlagAnswer[],
  gate: DraftGate,
  draft: () => CheckDraft,
  shown?: ShownVerdict,
): Promise<PostFlag[]> {
  if (!gate.advisory) return [];
  const hash = draftHash(key);
  let verdict =
    (await storedVerdict(writer.userId, hash)) ??
    (shown ? openSeal(writer.userId, hash, shown) : null);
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
      return [];
    }
    await recordVerdict(writer.userId, hash, verdict).catch((error: unknown) =>
      console.warn("[debate] verdict not stored", error),
    );
  }
  return verdict.problems.map((problem) => {
    const answer = answers.find((a) => sameProblem(a, problem));
    if (!answer) throw debateError("FLAGGED");
    return { ...problem, reason: answer.reason };
  });
}
