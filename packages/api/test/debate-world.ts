/**
 * A small debate for the fuzz test: four members and a moderator acting on one
 * bill. `act` performs one step, and `check` compares what every person's
 * screens say with rules computed here from the stored rows alone, so a
 * mistake in the app's own queries can't hide itself.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import type { ResponseVerb } from "@acme/validators";
import { deleteAccount } from "@acme/auth/delete-account";
import { eq, inArray } from "@acme/db";
import { db } from "@acme/db/client";
import {
  Bill,
  DebateBlock,
  DebatePost,
  DebateProfile,
  DebateStep,
  user,
} from "@acme/db/schema";
import {
  CONCEDABLE_KINDS,
  OBLIGATING_KINDS,
  RESPONSE_VERBS,
} from "@acme/validators";

import * as blocks from "../src/lib/debate/blocks";
import * as moderation from "../src/lib/debate/moderation";
import * as reads from "../src/lib/debate/reads";
import { HOLD_AFTER_REPORTS } from "../src/lib/debate/rules";
import { loadViewer } from "../src/lib/debate/store";
import { DEBATE_PAGE_MAX } from "../src/lib/debate/views";
import * as writes from "../src/lib/debate/writes";

type Post = typeof DebatePost.$inferSelect;

export const REPLY_VERBS = [...RESPONSE_VERBS, "proof"] as const;
type ReplyVerb = (typeof REPLY_VERBS)[number];

/** The last one has not passed the skills check. */
export const PEOPLE = ["Ana", "Ben", "Cy", "Dee"] as const;
const UNCHECKED = "Dee";

/**
 * One thing one person does. `pick` chooses among whatever exists by then, so
 * a list of actions still makes sense after some are taken out of it.
 */
export type Action =
  | { do: "argue"; who: number; steps: number }
  | { do: "reply"; who: number; verb: ResponseVerb; pick: number }
  /** Any post at all, so most of these must be refused. */
  | { do: "overstep"; who: number; verb: ReplyVerb; pick: number }
  | { do: "answer"; pick: number }
  | { do: "concede"; pick: number }
  | { do: "delete"; pick: number }
  | { do: "report"; who: number; pick: number }
  | { do: "hold"; pick: number }
  | { do: "moderate"; pick: number; outcome: "keep" | "remove" }
  | { do: "changeMind"; who: number; pick: number }
  | { do: "review"; who: number; pick: number }
  | { do: "block"; who: number; whom: number }
  | { do: "unblock"; who: number; whom: number }
  | { do: "leave"; who: number };

interface Person {
  id: string;
  name: (typeof PEOPLE)[number];
  gone: boolean;
}

/** An action with its target chosen, ready to run beside others. */
interface Planned {
  says: string;
  /** Rule codes this action may be refused with; anything else is a bug. */
  refusals: readonly string[];
  run: () => Promise<unknown>;
  /** Checked against the rows from before, when nothing else was running. */
  allowed?: () => void;
}

const at = <T>(list: readonly T[], pick: number): T | undefined =>
  list[pick % Math.max(1, list.length)];

const FOREIGN_KEY_VIOLATION = "23503";
const lostItsRow = (error: unknown) =>
  error instanceof Error &&
  (error.cause as { code?: string } | undefined)?.code ===
    FOREIGN_KEY_VIOLATION;

/** What the rows alone say about the debate. */
class Facts {
  readonly byId: Map<string, Post>;
  constructor(
    readonly posts: readonly Post[],
    readonly steps: readonly (typeof DebateStep.$inferSelect)[],
    readonly blocked: ReadonlySet<string>,
  ) {
    this.byId = new Map(posts.map((p) => [p.id, p]));
  }
  parent(post: Post) {
    return post.parentId ? this.byId.get(post.parentId) : undefined;
  }
  children(post: Post) {
    return this.posts.filter((p) => p.parentId === post.id);
  }
  hidden(post: Post) {
    return post.removedAt !== null || post.heldAt !== null;
  }
  /** Its author conceded it, or a post above it. */
  closed(post: Post): boolean {
    const above = this.parent(post);
    return (
      this.children(post).some((c) => c.resolution === "conceded") ||
      (above !== undefined && this.closed(above))
    );
  }
  hasLiveReplyBy(post: Post, authorId: string) {
    return this.children(post).some(
      (c) => c.authorId === authorId && c.removedAt === null,
    );
  }
  blocks(blocker: string, blocked: string | null) {
    return blocked !== null && this.blocked.has(`${blocker}>${blocked}`);
  }
  /** Requests `person` still has to answer. */
  owedBy(person: string) {
    return this.posts.filter((request) => {
      const target = this.parent(request);
      return (
        OBLIGATING_KINDS.has(request.kind) &&
        target?.authorId === person &&
        request.authorId !== person &&
        !this.hidden(request) &&
        !this.hidden(target) &&
        !this.closed(target) &&
        !this.hasLiveReplyBy(request, person) &&
        !this.blocks(person, request.authorId)
      );
    });
  }
}

/** How often `act` got each action through, so a test can tell if one never did. */
export const accepted = new Map<Action["do"], number>();

export class DebateWorld {
  /** What happened, in order, for the failure message. */
  readonly story: string[] = [];
  private words = 0;
  /** Each post's words before anyone erased them. */
  private readonly written = new Map<string, string[]>();

  private constructor(
    readonly debateId: string,
    readonly billId: string,
    readonly people: readonly Person[],
    readonly moderatorId: string,
  ) {}

  static async open() {
    const billId = randomUUID();
    await db.insert(Bill).values({
      id: billId,
      title: "To repair bridges, and for other purposes.",
      billNumber: `H.R. ${billId.slice(0, 8)}`,
      contentHash: "h",
      sourceWebsite: "congress.gov",
      url: `https://example.org/bill/${billId}`,
    });
    const people = PEOPLE.map((name) => ({
      id: `debate-fuzz-${randomUUID()}`,
      name,
      gone: false,
    }));
    const moderatorId = `debate-fuzz-${randomUUID()}`;
    await db.insert(user).values(
      [...people, { id: moderatorId, name: "Moderator" }].map((p) => ({
        id: p.id,
        name: p.name,
        email: `${p.id}@example.test`,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    );
    await db.insert(DebateProfile).values(
      people.map((p) => ({
        userId: p.id,
        // Everything public, so a leak on a profile is seen by everyone.
        stats: {
          karma: true,
          mindsChanged: true,
          ownMindChanges: true,
          wellArgued: true,
          frameworks: true,
        },
        checkPassedAt: p.name === UNCHECKED ? null : new Date(),
      })),
    );
    const debate = await reads.forBill({ billId }, await loadViewer(null));
    return new DebateWorld(debate.id, billId, people, moderatorId);
  }

  async close() {
    await db.delete(Bill).where(eq(Bill.id, this.billId));
    await db
      .delete(user)
      .where(
        inArray(user.id, [...this.people.map((p) => p.id), this.moderatorId]),
      );
  }

  private async facts() {
    const ids = this.people.map((p) => p.id);
    const [posts, blocked] = await Promise.all([
      db
        .select()
        .from(DebatePost)
        .where(eq(DebatePost.debateId, this.debateId))
        .orderBy(DebatePost.createdAt, DebatePost.id),
      db.select().from(DebateBlock).where(inArray(DebateBlock.blockerId, ids)),
    ]);
    const steps = posts.length
      ? await db
          .select()
          .from(DebateStep)
          .where(
            inArray(
              DebateStep.postId,
              posts.map((p) => p.id),
            ),
          )
          .orderBy(DebateStep.postId, DebateStep.position)
      : [];
    for (const post of posts)
      if (post.body)
        this.written.set(post.id, [
          post.body,
          ...steps.filter((s) => s.postId === post.id).map((s) => s.text),
        ]);
    return new Facts(
      posts,
      steps,
      new Set(blocked.map((b) => `${b.blockerId}>${b.blockedId}`)),
    );
  }

  /** Everyone's Your turn, as one list. */
  private turns(facts: Facts) {
    return this.people.flatMap((person) =>
      facts.owedBy(person.id).map((request) => ({ person, request })),
    );
  }

  private person(who: number) {
    const person = at(this.people, who);
    assert.ok(person);
    return person;
  }
  private nameOf(id: string | null) {
    return this.people.find((p) => p.id === id)?.name ?? "a deleted account";
  }
  private async writer(person: Person) {
    return { ...(await loadViewer(person.id)), userId: person.id };
  }
  /** Words no other post has, so finding them anywhere proves a leak. */
  private sentence(kind: string) {
    this.words += 1;
    return `Reason zq${this.words}qz is why the ${kind} holds.`;
  }
  private describe(post: Post) {
    const word = /zq\d+qz/.exec(this.written.get(post.id)?.[0] ?? "")?.[0];
    return `${this.nameOf(post.authorId)}'s ${post.kind} "${word ?? "erased"}"`;
  }

  private plan(action: Action, facts: Facts): Planned | null {
    if ("who" in action && this.person(action.who).gone) return null;
    switch (action.do) {
      case "argue": {
        const person = this.person(action.who);
        const body = this.sentence("argument");
        return {
          says: `${person.name} argues "${body}"`,
          refusals: [
            "POST_LIMIT",
            ...(person.name === UNCHECKED ? ["CHECK_REQUIRED"] : []),
          ],
          run: async () =>
            writes.postArgument(
              {
                debateId: this.debateId,
                side: "yes",
                body,
                steps: Array.from({ length: action.steps }, () => ({
                  type: "text" as const,
                  text: this.sentence("step"),
                })),
              },
              await this.writer(person),
            ),
        };
      }
      case "reply":
      case "overstep": {
        const person = this.person(action.who);
        const target = at(
          action.do === "overstep"
            ? facts.posts
            : facts.posts.filter(
                (p) =>
                  p.authorId !== person.id &&
                  !facts.hidden(p) &&
                  !facts.closed(p),
              ),
          action.pick,
        );
        if (!target) return null;
        return this.reply(person, action.verb, target, facts, [
          "CHECK_REQUIRED",
          "ASK_PROOF_CAP",
          ...(target.authorId === person.id ? ["OWN_POST"] : []),
          ...(action.verb === "proof" ? ["PROOF_NOT_YOURS"] : []),
          ...(facts.hidden(target) ? ["TARGET_REMOVED"] : []),
          ...(facts.closed(target) ? ["CONCEDED"] : []),
        ]);
      }
      // Whatever is in Your turn can be answered: no rule may refuse it.
      case "answer": {
        const turn = at(this.turns(facts), action.pick);
        if (!turn) return null;
        const { person, request } = turn;
        const verb = request.kind === "ask_proof" ? "proof" : "back_up";
        return this.reply(
          person,
          verb,
          request,
          facts,
          person.name === UNCHECKED ? ["CHECK_REQUIRED"] : [],
        );
      }
      case "concede": {
        const turn = at(
          this.turns(facts).filter((t) => CONCEDABLE_KINDS.has(t.request.kind)),
          action.pick,
        );
        if (!turn) return null;
        const { person, request } = turn;
        return {
          says: `${person.name} concedes to ${this.describe(request)}`,
          refusals: [],
          run: async () =>
            writes.concede(
              { requestId: request.id },
              await this.writer(person),
            ),
        };
      }
      case "delete": {
        const post = at(
          facts.posts.filter((p) => p.authorId && p.removedAt === null),
          action.pick,
        );
        const person = this.people.find((p) => p.id === post?.authorId);
        if (!post || !person) return null;
        return {
          says: `${person.name} deletes ${this.describe(post)}`,
          refusals: [],
          run: async () => writes.remove(post.id, await this.writer(person)),
        };
      }
      case "report":
      case "hold": {
        const post = at(
          facts.posts.filter((p) => p.removedAt === null),
          action.pick,
        );
        if (!post) return null;
        const reporters =
          action.do === "report"
            ? [this.person(action.who)]
            : this.people
                .filter((p) => p.id !== post.authorId && !p.gone)
                .slice(0, HOLD_AFTER_REPORTS);
        return {
          says: `${reporters.map((r) => r.name).join(", ")} report ${this.describe(post)}`,
          refusals: ["REPORT_LIMIT"],
          run: async () => {
            for (const reporter of reporters)
              await writes.report(
                { postId: post.id, reason: "abuse" },
                await this.writer(reporter),
              );
          },
        };
      }
      case "moderate": {
        const post = at(facts.posts, action.pick);
        if (!post) return null;
        return {
          says: `A moderator chooses ${action.outcome} for ${this.describe(post)}`,
          refusals: [],
          run: () =>
            moderation.decide(
              { postId: post.id, outcome: action.outcome },
              this.moderatorId,
            ),
        };
      }
      case "changeMind":
      case "review": {
        const person = this.person(action.who);
        const post = at(facts.posts, action.pick);
        if (!post) return null;
        return {
          says: `${person.name} ${action.do === "review" ? "reviews" : "changes their mind on"} ${this.describe(post)}`,
          refusals: [
            "OWN_POST",
            ...(facts.hidden(post) ? ["TARGET_REMOVED"] : []),
            ...(person.name === UNCHECKED ? ["CHECK_REQUIRED"] : []),
          ],
          allowed: () => this.mustBeReadable(post, facts),
          run: async () =>
            action.do === "review"
              ? writes.review(
                  { postId: post.id, checks: { noStepSkipped: true } as never },
                  await this.writer(person),
                )
              : writes.changeMind(
                  { postId: post.id, parts: [{ type: "sentence", index: 0 }] },
                  await this.writer(person),
                ),
        };
      }
      case "block":
      case "unblock": {
        const person = this.person(action.who);
        const other = this.person(action.whom);
        if (person === other || other.gone) return null;
        return {
          says: `${person.name} ${action.do}s ${other.name}`,
          refusals: [],
          run: () =>
            action.do === "block"
              ? blocks.block(person.id, other.id)
              : blocks.unblock(person.id, other.id),
        };
      }
      case "leave": {
        const person = this.person(action.who);
        return {
          says: `${person.name} deletes their account`,
          refusals: [],
          run: async () => {
            person.gone = true;
            await deleteAccount(db, person.id);
          },
        };
      }
    }
  }

  private mustBeReadable(target: Post, facts: Facts) {
    assert.ok(
      !facts.hidden(target),
      `it was accepted on a post nobody can read: ${this.describe(target)}`,
    );
  }

  private reply(
    person: Person,
    verb: ReplyVerb,
    target: Post,
    facts: Facts,
    refusals: string[],
  ): Planned {
    const [step] = facts.steps.filter((s) => s.postId === target.id);
    const quoted = step?.text ?? target.body;
    // An erased post has no words left to quote.
    const text = quoted === "" ? "erased" : quoted;
    const body = this.sentence(verb);
    return {
      says: `${person.name} replies ${verb} "${body}" to ${this.describe(target)}`,
      refusals: ["POST_LIMIT", ...refusals],
      allowed: () => {
        this.mustBeReadable(target, facts);
        assert.ok(
          !facts.closed(target),
          `the reply was accepted under a conceded post: ${this.describe(target)}`,
        );
      },
      run: async () =>
        writes.respond(
          {
            targetPostId: target.id,
            targetStepId: step?.id,
            verb,
            quote: { start: 0, end: text.length, text },
            body,
          },
          await this.writer(person),
        ),
    };
  }

  /** One step with nothing else running, so every refusal is explained. */
  async act(action: Action) {
    const planned = this.plan(action, await this.facts());
    if (!planned) return;
    this.story.push(planned.says);
    try {
      await planned.run();
    } catch (error) {
      const code = error instanceof Error ? error.message : String(error);
      this.story.push(`  refused: ${code}`);
      if (!planned.refusals.includes(code)) throw error;
      return;
    }
    planned.allowed?.();
    accepted.set(action.do, (accepted.get(action.do) ?? 0) + 1);
  }

  /**
   * Several people act at the same moment. Each may lose to another and be
   * refused by any rule, but nothing may break and the rules must hold after.
   */
  async actTogether(actions: readonly Action[]) {
    const facts = await this.facts();
    const planned = actions.flatMap((a) => this.plan(a, facts) ?? []);
    this.story.push(
      `At once: ${planned.map((p) => p.says).join(" | ") || "nothing"}`,
    );
    const results = await Promise.allSettled(planned.map((p) => p.run()));
    for (const [i, result] of results.entries()) {
      if (result.status === "fulfilled") continue;
      const error: unknown = result.reason;
      const code = error instanceof Error ? error.message : String(error);
      this.story.push(`  refused: ${planned[i]?.says}: ${code}`);
      // A rule's message is its name; anything longer is a crash, unless the
      // post or the person was deleted first and Postgres refused the row.
      if (!/^[A-Z_]+$/.test(code) && !lostItsRow(error)) throw error;
    }
  }

  async check() {
    const facts = await this.facts();
    this.checkRequests(facts);
    await Promise.all([
      this.checkScreens(null, facts),
      ...this.people
        .filter((p) => !p.gone)
        .map((p) => this.checkScreens(p, facts)),
    ]);
  }

  /** Every request's stored outcome matches the replies that are still there. */
  private checkRequests(facts: Facts) {
    for (const post of facts.posts) {
      const target = facts.parent(post);
      if (!target || !OBLIGATING_KINDS.has(post.kind)) {
        assert.equal(post.resolution, null, "only a request has an outcome");
        continue;
      }
      const what = `${this.describe(post)} to ${this.describe(target)}`;
      if (target.authorId === null || post.removedAt || target.removedAt)
        continue;
      const answered = facts.hasLiveReplyBy(post, target.authorId);
      if (post.resolution === "answered")
        assert.ok(answered, `marked answered with no answer left: ${what}`);
      if (post.resolution === "closed")
        assert.ok(facts.closed(target), `closed with no concession: ${what}`);
      if (post.resolution === null) {
        assert.ok(!answered, `answered but still waiting: ${what}`);
        assert.ok(!facts.closed(target), `waiting under a concession: ${what}`);
      }
      assert.ok(
        facts.children(target).filter((c) => c.resolution === "conceded")
          .length <= 1,
        `conceded twice: ${this.describe(target)}`,
      );
    }
  }

  private async checkScreens(person: Person | null, facts: Facts) {
    const who = person?.name ?? "A visitor";
    const viewer = await loadViewer(person?.id ?? null);
    const [views, profiles, onBill, inbox, summary] = await Promise.all([
      reads.viewsOfDebate(this.debateId, viewer),
      Promise.all(
        this.people
          .filter((p) => !p.gone)
          .map((p) => reads.profile(p.id, viewer)),
      ),
      reads.billArguments(this.billId),
      person && reads.inbox({ ...viewer, userId: person.id }),
      reads.viewerSummary(person),
    ]);
    // What the debate, thread, steps, "why" and map screens are given.
    const debate = views.debate(DEBATE_PAGE_MAX);
    const posts = facts.posts.flatMap((p) => views.post(p.id) ?? []);
    const threads = debate.arguments.flatMap((a) => {
      const post = views.post(a.id);
      return post ? [views.thread(post)] : [];
    });
    const steps = posts.map((p) => views.steps(p));
    const whys = posts.map((p) => views.why(p));

    const seen = JSON.stringify([
      debate,
      threads,
      whys,
      views.map(),
      profiles,
      steps,
      inbox,
    ]);
    for (const post of facts.posts) {
      const blocked = person !== null && facts.blocks(person.id, post.authorId);
      if (!facts.hidden(post) && !blocked) continue;
      const leaked = this.written
        .get(post.id)
        ?.flatMap((text) => /zq\d+qz/.exec(text)?.[0] ?? [])
        .find((word) => seen.includes(word));
      const why = blocked ? "blocked" : post.heldAt ? "held" : "removed";
      assert.equal(
        leaked,
        undefined,
        `${who} can still read ${why} words from ${this.describe(post)}`,
      );
    }

    for (const thread of threads) {
      const shown = thread.replies.filter((r) => !r.removed).length;
      assert.equal(
        thread.post.responseCount,
        shown,
        `${who} sees a reply count that differs from the replies`,
      );
    }
    assert.equal(
      onBill.argumentCount,
      facts.posts.filter((p) => p.kind === "argument" && !facts.hidden(p))
        .length,
      "the bill's argument count differs from its readable arguments",
    );

    if (!person || !inbox) return;
    const owed = facts.owedBy(person.id).map((r) => r.id);
    const same = (screen: string, ids: string[]) =>
      assert.deepEqual(
        [...ids].sort(),
        [...owed].sort(),
        `${who}'s ${screen} lists the wrong requests: ${facts.posts
          .filter((p) => owed.includes(p.id) !== ids.includes(p.id))
          .map((p) => this.describe(p))
          .join(", ")}`,
      );
    same(
      "Your turn",
      inbox.owed.map((o) => o.request.id),
    );
    same(
      "threads",
      threads.flatMap((t) =>
        t.replies.filter((r) => r.owedByYou).map((r) => r.id),
      ),
    );
    assert.equal(summary.owedCount, owed.length, `${who}'s badge is wrong`);
    assert.equal(
      debate.arguments.reduce((n, a) => n + a.waitingOnYou, 0),
      owed.length,
      `${who}'s "waiting on you" on the arguments is wrong`,
    );
  }
}
