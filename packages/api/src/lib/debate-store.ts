/**
 * Database reads for debate maps: one bill's map, a writer's record and a
 * reader's own positions. The rules applied to them are in `./debate`.
 */
import type { DebateAnswer } from "@acme/validators";
import { desc, inArray, max, or } from "@acme/db";
import { db } from "@acme/db/client";
import {
  DebateBillAnswer,
  DebateClaim,
  DebateExplanation,
  DebateLink,
  DebateMindChange,
  DebatePosition,
} from "@acme/db/schema";
import { DEBATE_CLAIM_MAX, tidyDebateText } from "@acme/validators";

import type { Clash, DebateRecord, MapClaim } from "./debate";
import {
  claimStatuses,
  closedClaims,
  EMPTY_RECORD,
  findClashes,
  mindChangeCredits,
} from "./debate";

/** A map larger than this needs paging before it needs to be drawn. */
const LINKS_PER_BILL = 600;

export type ClaimRow = typeof DebateClaim.$inferSelect;
export type LinkRow = typeof DebateLink.$inferSelect;

export function goneState(
  claim: Pick<ClaimRow, "withdrawnAt" | "deletedAt" | "hiddenAt">,
): MapClaim["gone"] {
  if (claim.deletedAt || claim.hiddenAt) return "removed";
  return claim.withdrawnAt ? "given_up" : null;
}

export function toMapClaim(claim: ClaimRow): MapClaim {
  return { id: claim.id, gone: goneState(claim) };
}

/** Where each claim stands on one bill, and which are closed to replies. */
export function billState(
  claims: readonly ClaimRow[],
  links: readonly LinkRow[],
) {
  return {
    statuses: claimStatuses(claims.map(toMapClaim), links),
    closed: closedClaims(
      new Set(claims.filter((c) => c.withdrawnAt).map((c) => c.id)),
      links,
    ),
  };
}

/**
 * Adds an argument from an official source, such as a ballot's voter guide, to
 * a bill's question. It has no author, so it is never conceded and waits on
 * nobody. Nothing in the app calls this yet: only California measures have
 * voter-guide arguments, and debates attach to bills.
 */
export async function addOfficialArgument(
  billId: string,
  side: "yes" | "no",
  body: string,
  label: string,
  url: string | null = null,
): Promise<{ id: string }> {
  const words = tidyDebateText(body);
  const source = tidyDebateText(label);
  if (!words || Array.from(words).length > DEBATE_CLAIM_MAX)
    throw new Error("An official argument needs 1 to 280 characters.");
  if (!source) throw new Error("An official argument needs a source label.");
  return db.transaction(async (tx) => {
    const [claim] = await tx
      .insert(DebateClaim)
      .values({
        kind: "point",
        body: words,
        originBillId: billId,
        officialSource: source,
        officialUrl: url,
      })
      .returning({ id: DebateClaim.id });
    if (!claim) throw new Error("The official argument was not saved.");
    await tx
      .insert(DebateLink)
      .values({ billId, fromId: claim.id, toId: null, relation: side });
    return claim;
  });
}

export async function linksOnBills(billIds: string[]): Promise<LinkRow[]> {
  if (!billIds.length) return [];
  return db
    .select()
    .from(DebateLink)
    .where(inArray(DebateLink.billId, billIds))
    .orderBy(desc(DebateLink.createdAt))
    .limit(LINKS_PER_BILL * billIds.length);
}

/** Bills with a debate, the most recently written in first. */
export async function debatedBills(limit: number): Promise<string[]> {
  const rows = await db
    .select({ billId: DebateLink.billId })
    .from(DebateLink)
    .groupBy(DebateLink.billId)
    .orderBy(desc(max(DebateLink.createdAt)))
    .limit(limit);
  return rows.map((row) => row.billId);
}

export async function claimsById(ids: string[]): Promise<ClaimRow[]> {
  if (!ids.length) return [];
  return db.select().from(DebateClaim).where(inArray(DebateClaim.id, ids));
}

export function claimIdsIn(links: readonly LinkRow[]): string[] {
  const ids = new Set<string>();
  for (const link of links) {
    ids.add(link.fromId);
    if (link.toId) ids.add(link.toId);
  }
  return [...ids];
}

function group<T>(rows: readonly T[], key: (row: T) => string) {
  const grouped = new Map<string, T[]>();
  for (const row of rows) {
    const list = grouped.get(key(row)) ?? [];
    list.push(row);
    grouped.set(key(row), list);
  }
  return grouped;
}

export interface Positions {
  positions: Map<string, boolean>;
  answers: Map<string, DebateAnswer>;
  explanations: Map<string, string>;
  clashes: Clash[];
}

/** Each reader's positions and the clashes among them. */
export async function positionsFor(
  userIds: string[],
): Promise<Map<string, Positions>> {
  const result = new Map<string, Positions>();
  if (!userIds.length) return result;
  const [positions, answers, explanations] = await Promise.all([
    db
      .select()
      .from(DebatePosition)
      .where(inArray(DebatePosition.userId, userIds)),
    db
      .select()
      .from(DebateBillAnswer)
      .where(inArray(DebateBillAnswer.userId, userIds)),
    db
      .select()
      .from(DebateExplanation)
      .where(inArray(DebateExplanation.userId, userIds)),
  ]);

  // Every link that touches a held claim, wherever it is used.
  const heldIds = [
    ...new Set(positions.filter((p) => p.holds).map((p) => p.claimId)),
  ];
  const touching = heldIds.length
    ? await db
        .select()
        .from(DebateLink)
        .where(
          or(
            inArray(DebateLink.fromId, heldIds),
            inArray(DebateLink.toId, heldIds),
          ),
        )
    : [];
  // A belief reaches an answer through a point, so the points' own links to
  // the question are needed too.
  const pointIds = [
    ...new Set(
      touching.flatMap((link) =>
        link.relation === "supports" && link.toId ? [link.toId] : [],
      ),
    ),
  ];
  const toQuestion = pointIds.length
    ? await db
        .select()
        .from(DebateLink)
        .where(inArray(DebateLink.fromId, pointIds))
    : [];
  const links = [
    ...new Map(
      [...touching, ...toQuestion].map((link) => [link.id, link]),
    ).values(),
  ];
  const claims = await claimsById(claimIdsIn(links));
  const beliefs = new Set(
    claims.filter((c) => c.kind === "belief").map((c) => c.id),
  );
  const gone = new Set(claims.filter((c) => goneState(c)).map((c) => c.id));
  const writer = new Map(claims.map((c) => [c.id, c.authorId]));
  const joined = links.map((link) => ({
    ...link,
    own: link.authorId === writer.get(link.fromId),
  }));

  const positionsByUser = group(positions, (row) => row.userId);
  const answersByUser = group(answers, (row) => row.userId);
  const explanationsByUser = group(explanations, (row) => row.userId);
  for (const userId of userIds) {
    const held = new Map(
      (positionsByUser.get(userId) ?? []).map((p) => [p.claimId, p.holds]),
    );
    const answered = new Map(
      (answersByUser.get(userId) ?? []).map((a) => [a.billId, a.answer]),
    );
    result.set(userId, {
      positions: held,
      answers: answered,
      explanations: new Map(
        (explanationsByUser.get(userId) ?? []).map((e) => [e.clashKey, e.body]),
      ),
      clashes: findClashes({
        positions: held,
        answers: answered,
        links: joined,
        beliefs,
        gone,
      }),
    });
  }
  return result;
}

/**
 * Each writer's record. Positions stay private: only how many there are, and
 * how many clash without an explanation, leave this function for other readers.
 */
export async function recordsFor(
  userIds: string[],
): Promise<Map<string, DebateRecord>> {
  const records = new Map<string, DebateRecord>(
    userIds.map((id) => [id, { ...EMPTY_RECORD }]),
  );
  if (!userIds.length) return records;

  const authored = await db
    .select()
    .from(DebateClaim)
    .where(inArray(DebateClaim.authorId, userIds));
  const authoredIds = authored.map((claim) => claim.id);
  const owner = new Map(
    authored.flatMap((claim) =>
      claim.authorId ? [[claim.id, claim.authorId] as const] : [],
    ),
  );

  for (const claim of authored) {
    const record = records.get(owner.get(claim.id) ?? "");
    if (!record || claim.deletedAt || claim.hiddenAt) continue;
    if (claim.withdrawnAt) record.gaveUp += 1;
    else if (claim.quoteChecked) record.checkedQuotes += 1;
  }

  if (authoredIds.length) {
    const changed = await db
      .select({
        claimId: DebateMindChange.claimId,
        userId: DebateMindChange.userId,
      })
      .from(DebateMindChange)
      .where(inArray(DebateMindChange.claimId, authoredIds));
    const debateOf = new Map(
      authored.map((claim) => [claim.id, claim.originBillId ?? claim.id]),
    );
    const credits = mindChangeCredits(
      changed.map((row) => ({
        authorId: owner.get(row.claimId) ?? null,
        userId: row.userId,
        debateId: debateOf.get(row.claimId) ?? row.claimId,
      })),
    );
    for (const [authorId, total] of credits) {
      const record = records.get(authorId);
      if (record) record.changedMinds = total;
    }

    const bills = await db
      .selectDistinct({ billId: DebateLink.billId })
      .from(DebateLink)
      .where(inArray(DebateLink.toId, authoredIds));
    const links = await linksOnBills(bills.map((row) => row.billId));
    const claims = await claimsById(claimIdsIn(links));
    const authorOf = new Map(claims.map((c) => [c.id, c.authorId]));
    const counted = new Set<string>();
    for (const [, billLinks] of group(links, (link) => link.billId)) {
      const ids = new Set(claimIdsIn(billLinks));
      const statuses = claimStatuses(
        claims.filter((c) => ids.has(c.id)).map(toMapClaim),
        billLinks,
      );
      for (const link of billLinks) {
        if (link.relation !== "challenges" || !link.toId) continue;
        const target = owner.get(link.toId);
        const status = statuses.get(link.fromId);
        const key = `${link.fromId}\n${link.toId}`;
        if (
          !target ||
          counted.has(key) ||
          status === "given_up" ||
          status === "removed" ||
          authorOf.get(link.fromId) === target
        )
          continue;
        counted.add(key);
        const record = records.get(target);
        if (!record) continue;
        record.challenged += 1;
        if (status === "unanswered") record.answered += 1;
      }
    }
  }

  for (const [userId, held] of await positionsFor(userIds)) {
    const record = records.get(userId);
    if (!record) continue;
    record.positions = held.positions.size + held.answers.size;
    record.openClashes = held.clashes.filter(
      (clash) => !held.explanations.has(clash.key),
    ).length;
  }
  return records;
}
