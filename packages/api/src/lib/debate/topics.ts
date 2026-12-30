// A debate row is only written the first time someone opens its question, so
// the rows alone would leave out every question nobody has opened yet.
import type { DebateMascot, TrillionGraph } from "@acme/validators";
import { and, eq, inArray, isNull, ne } from "@acme/db";
import { db } from "@acme/db/client";
import { Bill, Debate, DebateMindChange, DebatePost } from "@acme/db/schema";
import { publicName } from "@acme/validators";

import { getCachedTrillionGraph, getCaliforniaGuide } from "../civic";
import { gatedTrillionGraph } from "../trillion";
import {
  cruxQuestion,
  guideArguments,
  officialArgumentsUnder,
} from "./official";
import { billRefColumns, loadPeople } from "./store";

export interface DebateTopicSource {
  kind: "measure" | "bill";
  /** "43" for a measure, "H.R. 1234" for a bill. */
  number: string;
}

export type DebateTopicTarget =
  | { kind: "debate"; id: string }
  | { kind: "crux"; number: string; cruxId: string; electionDate: string };

export interface DebateTopic {
  key: string;
  question: string;
  source: DebateTopicSource;
  open: DebateTopicTarget;
  argumentCount: number;
  replyCount: number;
  /** Minds changed by each side's posts. An older server omits it. */
  flips?: Flips;
  /** Up to three people who posted here, the latest first. */
  people: { id: string; name: string; mascot: DebateMascot | null }[];
  /** When a person last posted; null while only official arguments stand. */
  lastActivityAt: Date | null;
}

export interface Flips {
  yes: number;
  no: number;
}

/**
 * Counts each mind change for the side of the argument it happened under, so a
 * reply that changes a mind scores for its own side of the question.
 */
export function flipsBySide(
  posts: readonly {
    id: string;
    parentId: string | null;
    side: string | null;
  }[],
  changes: readonly { postId: string }[],
): Flips {
  const byId = new Map(posts.map((post) => [post.id, post]));
  const flips = { yes: 0, no: 0 };
  for (const { postId } of changes) {
    let post = byId.get(postId);
    while (post && !post.side)
      post = post.parentId ? byId.get(post.parentId) : undefined;
    if (post?.side === "yes" || post?.side === "no") flips[post.side] += 1;
  }
  return flips;
}

const MAX_TOPICS = 40;
const PEOPLE = 3;

export const measureKey = (
  electionDate: string,
  number: string,
  cruxId: string,
) => `measure:${electionDate}:${number}:${cruxId}`;

export function leadCrux(graph: TrillionGraph): string | null {
  const cruxes = graph.nodes.filter((n) => n.kind === "crux");
  const [lead] = cruxes.sort(
    (a, b) =>
      (a.highlight?.rank ?? Number.MAX_SAFE_INTEGER) -
      (b.highlight?.rank ?? Number.MAX_SAFE_INTEGER),
  );
  return lead?.id ?? null;
}

export interface StoredPost {
  kind: string;
  authorId: string | null;
  createdAt: Date;
}

export function postActivity(posts: readonly StoredPost[]) {
  const newestFirst = [...posts].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );
  const writers = newestFirst.flatMap((p) =>
    p.authorId ? [{ authorId: p.authorId, at: p.createdAt }] : [],
  );
  const argumentCount = posts.filter((p) => p.kind === "argument").length;
  return {
    argumentCount,
    replyCount: posts.length - argumentCount,
    writerIds: [...new Set(writers.map((w) => w.authorId))].slice(0, PEOPLE),
    lastActivityAt: writers[0]?.at ?? null,
  };
}

export function orderTopics<
  T extends Pick<DebateTopic, "key" | "source" | "lastActivityAt">,
>(stored: readonly T[], published: readonly T[]): T[] {
  const taken = new Set(stored.map((t) => t.key));
  return [...stored, ...published.filter((t) => !taken.has(t.key))]
    .sort(
      (a, b) =>
        (b.lastActivityAt?.getTime() ?? 0) -
          (a.lastActivityAt?.getTime() ?? 0) ||
        a.source.number.localeCompare(b.source.number, "en", { numeric: true }),
    )
    .slice(0, MAX_TOPICS);
}

type UnnamedTopic = Omit<DebateTopic, "people"> & { writerIds: string[] };

async function publishedTopics(): Promise<UnnamedTopic[]> {
  const guide = await getCaliforniaGuide();
  if (!guide) return [];
  const topics = await Promise.all(
    guide.measures.map(async (entry) => {
      const { number } = entry;
      const graph = gatedTrillionGraph(
        guide,
        number,
        await getCachedTrillionGraph(guide.electionDate, number),
        guide.relationshipSources ?? [],
      );
      const cruxId = graph && leadCrux(graph);
      const question = graph && cruxId && cruxQuestion(graph, cruxId);
      if (!graph || !cruxId || !question) return null;
      const topic: UnnamedTopic = {
        key: measureKey(guide.electionDate, number, cruxId),
        question,
        source: { kind: "measure", number },
        open: {
          kind: "crux",
          number,
          cruxId,
          electionDate: guide.electionDate,
        },
        argumentCount:
          officialArgumentsUnder(graph, cruxId).length ||
          guideArguments(entry).length,
        replyCount: 0,
        writerIds: [],
        lastActivityAt: null,
      };
      return topic;
    }),
  );
  return topics.flatMap((t) => (t ? [t] : []));
}

/** What a stored debate is about. Framework debates are reached from inside the others. */
function anchorOf(
  debate: typeof Debate.$inferSelect,
  bills: ReadonlyMap<string, { id: string; number: string; title: string }>,
): Pick<UnnamedTopic, "key" | "question" | "source"> | null {
  switch (debate.kind) {
    case "measure": {
      const { measureNumber: number, electionDate, cruxId } = debate;
      if (!number || !electionDate || !cruxId) return null;
      return {
        key: measureKey(electionDate, number, cruxId),
        question: debate.question,
        source: { kind: "measure", number },
      };
    }
    case "bill": {
      const bill = debate.billId ? bills.get(debate.billId) : undefined;
      if (!bill) return null;
      // The stored question is only "Is H.R. 1 a good idea?", so the list
      // names the bill by its plain headline.
      return {
        key: `bill:${bill.id}`,
        question: bill.title,
        source: { kind: "bill", number: bill.number },
      };
    }
    case "framework":
      return null;
  }
}

/** Debates with a post a reader can see, not counting Billion's. */
async function storedTopics(): Promise<UnnamedTopic[]> {
  const posts = await db
    .select({
      id: DebatePost.id,
      parentId: DebatePost.parentId,
      side: DebatePost.side,
      debateId: DebatePost.debateId,
      kind: DebatePost.kind,
      authorId: DebatePost.authorId,
      createdAt: DebatePost.createdAt,
    })
    .from(DebatePost)
    .innerJoin(Debate, eq(Debate.id, DebatePost.debateId))
    .where(
      and(
        ne(Debate.kind, "framework"),
        isNull(DebatePost.billionLens),
        isNull(DebatePost.removedAt),
        isNull(DebatePost.heldAt),
      ),
    );
  if (!posts.length) return [];
  const debates = await db
    .select()
    .from(Debate)
    .where(inArray(Debate.id, [...new Set(posts.map((p) => p.debateId))]));
  const changes = await db
    .select({ postId: DebateMindChange.postId })
    .from(DebateMindChange)
    .where(
      inArray(
        DebateMindChange.postId,
        posts.map((p) => p.id),
      ),
    );
  const billIds = debates.flatMap((d) => (d.billId ? [d.billId] : []));
  const bills = new Map(
    billIds.length
      ? (
          await db
            .select(billRefColumns)
            .from(Bill)
            .where(inArray(Bill.id, billIds))
        ).map((bill) => [bill.id, bill])
      : [],
  );
  return debates.flatMap((debate): UnnamedTopic[] => {
    const anchor = anchorOf(debate, bills);
    const own = posts.filter((p) => p.debateId === debate.id);
    const activity = postActivity(own);
    const flips = flipsBySide(own, changes);
    if (!anchor) return [];
    return [
      {
        ...anchor,
        open: { kind: "debate", id: debate.id },
        ...activity,
        flips,
      },
    ];
  });
}

/** `blocked`: people the reader blocked, whose faces the rows leave out. */
export async function debateTopics(
  blocked: ReadonlySet<string> = new Set(),
): Promise<DebateTopic[]> {
  const [stored, published] = await Promise.all([
    storedTopics(),
    publishedTopics(),
  ]);
  const topics = orderTopics(stored, published);
  const people = await loadPeople(topics.flatMap((t) => t.writerIds));
  return topics.map(({ writerIds, ...topic }) => ({
    ...topic,
    people: writerIds.flatMap((id) => {
      const person = people.get(id);
      return person && !blocked.has(id)
        ? [{ id, name: publicName(person.name), mascot: person.mascot }]
        : [];
    }),
  }));
}
