import assert from "node:assert/strict";
import test from "node:test";

import {
  DEBATE_TURN_BUTTONS,
  debateSuggestion,
  mindChangeParts,
  postNoun,
  quotesTarget,
} from "@acme/validators";

import type { DebateRecord, MapClaim, MapLink, Rankable } from "./debate";
import {
  backedClaims,
  billPassages,
  changedByConceding,
  claimStatuses,
  closedClaims,
  commonGround,
  compareClaims,
  controversy,
  debateOpen,
  EMPTY_RECORD,
  findClashes,
  hasProof,
  isSourceUrl,
  mindChangeCredits,
  openChallenges,
  pollShares,
  proofRequestStanding,
  quoteAppears,
  screenText,
  threadUnder,
  turnsOwed,
} from "./debate";

const claim = (id: string, gone: MapClaim["gone"] = null): MapClaim => ({
  id,
  gone,
});
const challenge = (fromId: string, toId: string): MapLink => ({
  fromId,
  toId,
  relation: "challenges",
});

void test("debates stay closed unless the deployment switches them on", () => {
  assert.equal(debateOpen({}), false);
  assert.equal(debateOpen({ DEBATES: "true" }), false);
  assert.equal(debateOpen({ DEBATES: "on" }), true);
});

void test("an unanswered challenge stands until it is answered", () => {
  const claims = [claim("a"), claim("b"), claim("c")];
  const open = claimStatuses(claims.slice(0, 2), [challenge("b", "a")]);
  assert.equal(open.get("a"), "unanswered");
  assert.equal(open.get("b"), "untested");

  const links = [challenge("b", "a"), challenge("c", "b")];
  const answered = claimStatuses(claims, links);
  assert.equal(answered.get("a"), "holding");
  assert.equal(answered.get("b"), "unanswered");
  assert.equal(openChallenges("a", links, answered), 0);
  assert.equal(openChallenges("b", links, answered), 1);
});

void test("a condition leaves both claims where they stood", () => {
  const claims = [claim("a"), claim("b"), claim("c")];
  const condition: MapLink = { fromId: "b", toId: "a", relation: "condition" };
  const links = [condition];
  const statuses = claimStatuses(claims.slice(0, 2), links);
  assert.equal(statuses.get("a"), "untested");
  assert.equal(statuses.get("b"), "untested");
  assert.equal(openChallenges("a", links, statuses), 0);

  const challenged = claimStatuses(claims, [condition, challenge("c", "b")]);
  assert.equal(challenged.get("a"), "untested");
  assert.equal(challenged.get("b"), "unanswered");
});

void test("repeating a challenge changes nothing once each copy is answered", () => {
  const claims = ["a", "b1", "b2", "b3", "c"].map((id) => claim(id));
  const links = ["b1", "b2", "b3"].flatMap((id) => [
    challenge(id, "a"),
    challenge("c", id),
  ]);
  assert.equal(claimStatuses(claims, links).get("a"), "holding");
});

void test("a circle of challenges is disputed, with no winner", () => {
  const statuses = claimStatuses(
    [claim("a"), claim("b")],
    [challenge("a", "b"), challenge("b", "a")],
  );
  assert.equal(statuses.get("a"), "disputed");
  assert.equal(statuses.get("b"), "disputed");
});

void test("a challenge its writer gave up no longer counts", () => {
  const statuses = claimStatuses(
    [claim("a"), claim("b", "given_up")],
    [challenge("b", "a")],
  );
  assert.equal(statuses.get("a"), "untested");
  assert.equal(statuses.get("b"), "given_up");
});

void test("backing needs a checked quote that still stands", () => {
  const claims = [
    { id: "point", quoteChecked: false },
    { id: "quote", quoteChecked: true },
    { id: "doubt", quoteChecked: false },
  ];
  const support: MapLink = {
    fromId: "quote",
    toId: "point",
    relation: "supports",
  };
  const clean = claimStatuses(
    claims.map((c) => claim(c.id)),
    [support],
  );
  assert.ok(backedClaims(claims, [support], clean).has("point"));

  const links = [support, challenge("doubt", "quote")];
  const doubted = claimStatuses(
    claims.map((c) => claim(c.id)),
    links,
  );
  assert.equal(backedClaims(claims, links, doubted).has("point"), false);
});

const rankable = (id: string, over: Partial<Rankable> = {}): Rankable => ({
  id,
  status: "untested",
  backed: false,
  record: EMPTY_RECORD,
  createdAt: new Date(0),
  ...over,
});

void test("a claim's own state outranks its writer's record", () => {
  const veteran: DebateRecord = {
    ...EMPTY_RECORD,
    answered: 90,
    checkedQuotes: 90,
    positions: 90,
  };
  const order = [
    rankable("veteran", { record: veteran }),
    rankable("newcomer", { backed: true }),
    rankable("tested", { status: "holding" }),
    rankable("withdrawn", { status: "given_up", record: veteran }),
  ]
    .sort(compareClaims)
    .map((item) => item.id);
  assert.deepEqual(order, ["tested", "newcomer", "veteran", "withdrawn"]);
});

void test("a fresh challenge does not bury a claim", () => {
  const order = [
    rankable("fresh", { createdAt: new Date(1) }),
    rankable("challenged", { status: "unanswered", createdAt: new Date(2) }),
  ]
    .sort(compareClaims)
    .map((item) => item.id);
  assert.deepEqual(order, ["challenged", "fresh"]);
});

void test("holding a claim and its challenge is a clash", () => {
  const facts = {
    positions: new Map([
      ["a", true],
      ["b", true],
    ]),
    answers: new Map(),
    beliefs: new Set<string>(),
    gone: new Set<string>(),
  };
  const link = { ...challenge("b", "a"), billId: "bill" };
  assert.deepEqual(
    findClashes({ ...facts, links: [{ ...link, own: true }] }).map(
      (c) => c.key,
    ),
    ["both:a:b"],
  );
  // Another reader joining two held claims cannot create a clash.
  assert.deepEqual(
    findClashes({ ...facts, links: [{ ...link, own: false }] }),
    [],
  );
});

void test("a belief clashes with an answer it argues against", () => {
  const links = [
    {
      billId: "bill",
      fromId: "belief",
      toId: "point",
      relation: "supports" as const,
      own: false,
    },
    {
      billId: "bill",
      fromId: "point",
      toId: null,
      relation: "no" as const,
      own: true,
    },
  ];
  const base = {
    positions: new Map([
      ["belief", true],
      ["point", true],
    ]),
    answers: new Map([["bill", "yes" as const]]),
    links,
    beliefs: new Set(["belief"]),
    gone: new Set<string>(),
  };
  assert.equal(findClashes(base).length, 1);
  for (const answer of ["no", "unsure"] as const)
    assert.equal(
      findClashes({ ...base, answers: new Map([["bill", answer]]) }).length,
      0,
    );
  // Holding the belief alone is not agreeing that it carries to this point.
  assert.equal(
    findClashes({ ...base, positions: new Map([["belief", true]]) }).length,
    0,
  );
  // Nor can another reader turn someone's point toward the other answer.
  assert.equal(
    findClashes({
      ...base,
      links: links.map((link) => ({ ...link, own: false })),
    }).length,
    0,
  );
});

void test("quotes must match word for word", () => {
  const text = "The Secretary shall publish a report   every year.";
  assert.ok(quoteAppears(text, "shall publish a report every year"));
  assert.ok(quoteAppears(text, "“The Secretary shall publish”"));
  assert.equal(quoteAppears(text, "may publish a report every year"), false);
  assert.equal(quoteAppears(text, "report"), false);
});

void test("writing is one short claim, with links kept to the source field", () => {
  assert.deepEqual(screenText("  Costs\n\nrise.  ", 280), {
    ok: true,
    body: "Costs rise.",
  });
  assert.deepEqual(screenText("   ", 280), { ok: false, error: "empty" });
  assert.deepEqual(screenText("a".repeat(281), 280), {
    ok: false,
    error: "too_long",
  });
  assert.deepEqual(screenText("see https://example.com", 280), {
    ok: false,
    error: "too_many_links",
  });
  assert.ok(isSourceUrl("https://www.cbo.gov/publication/1"));
  assert.equal(isSourceUrl("javascript:alert(1)"), false);
  assert.equal(isSourceUrl("http://example.com"), false);
  assert.equal(isSourceUrl("https://user:pass@example.com"), false);
});

void test("a poll shows nothing until the reader chooses", () => {
  const votes = [
    { userId: "a", option: 0 },
    { userId: "b", option: 0 },
    { userId: "c", option: 1 },
  ];
  assert.deepEqual(pollShares(2, votes, "d", false), {
    choice: null,
    shares: null,
  });
  assert.deepEqual(pollShares(2, votes, undefined, false).shares, null);
  assert.deepEqual(pollShares(2, votes, "c", false), {
    choice: 1,
    shares: [67, 33],
  });
  assert.deepEqual(pollShares(2, [], "d", true).shares, [0, 0]);
});

void test("every offered passage can be quoted from the bill", () => {
  const text =
    "SEC. 2. Findings.\nA covered entity shall provide an individual with access to data; the Commission may enforce this requirement against any entity.";
  const passages = billPassages(text);
  assert.equal(passages.length, 2);
  for (const passage of passages) assert.ok(quoteAppears(text, passage));
  assert.deepEqual(billPassages(text, "commission").length, 1);
});

const claims = (...ids: string[]) => ids.map((id) => ({ id, gone: null }));

void test("a debate argued on both sides outranks a one-sided one", () => {
  const split = [
    { fromId: "a", toId: null, relation: "yes" as const },
    { fromId: "b", toId: null, relation: "no" as const },
  ];
  const oneSided = [
    { fromId: "a", toId: null, relation: "yes" as const },
    { fromId: "b", toId: null, relation: "yes" as const },
  ];
  const statuses = claimStatuses(claims("a", "b"), split);
  assert.ok(controversy(split, statuses) > controversy(oneSided, statuses));
});

const at = (day: number) => new Date(Date.UTC(2026, 0, day));
const reply = (
  fromId: string,
  toId: string,
  relation: "challenges" | "condition" | "supports",
  day = 1,
) => ({ fromId, toId, relation, createdAt: at(day) });
const owed = (
  links: ReturnType<typeof reply>[],
  options: {
    ids?: string[];
    gone?: Record<string, MapClaim["gone"]>;
    requests?: { claimId: string; createdAt: Date }[];
    closed?: string[];
    unproven?: string[];
  } = {},
) =>
  turnsOwed({
    mine: new Set(["me"]),
    links,
    requests: options.requests ?? [],
    statuses: claimStatuses(
      (options.ids ?? ["me", "them", "reply"]).map((id) => ({
        id,
        gone: options.gone?.[id] ?? null,
      })),
      links,
    ),
    closed: new Set(options.closed),
    unproven: new Set(options.unproven ?? ["me"]),
  });

void test("a turn lasts until the challenge is answered or the claim is given up", () => {
  const challenged = [reply("them", "me", "challenges")];
  assert.deepEqual(
    owed(challenged).map((turn) => [turn.kind, turn.claimId]),
    [["challenge", "me"]],
  );
  assert.equal(
    owed([...challenged, reply("reply", "them", "challenges")]).length,
    0,
  );
  assert.equal(owed(challenged, { gone: { me: "given_up" } }).length, 0);
});

void test("a condition waits on its writer like a challenge does", () => {
  const conditioned = [reply("them", "me", "condition")];
  assert.deepEqual(
    owed(conditioned).map((turn) => turn.kind),
    ["condition"],
  );
  assert.equal(
    owed([...conditioned, reply("reply", "them", "challenges")]).length,
    0,
  );
  // Backing asks nothing of the writer.
  assert.equal(owed([reply("them", "me", "supports")]).length, 0);
});

void test("a proof request waits until the claim shows proof", () => {
  const requests = [{ claimId: "me", createdAt: at(2) }];
  assert.deepEqual(
    owed([], { requests }).map((turn) => turn.kind),
    ["proof"],
  );
  assert.equal(owed([], { requests, unproven: [] }).length, 0);
  assert.equal(
    owed([], { requests: [{ claimId: "them", createdAt: at(2) }] }).length,
    0,
  );
});

void test("turns are listed oldest first and a closed claim owes nothing", () => {
  const links = [
    reply("them", "me", "challenges", 3),
    reply("other", "me", "condition", 1),
  ];
  const options = {
    ids: ["me", "them", "other"],
    requests: [{ claimId: "me", createdAt: at(2) }],
  };
  assert.deepEqual(
    owed(links, options).map((turn) => turn.kind),
    ["condition", "proof", "challenge"],
  );
  assert.deepEqual(owed(links, { ...options, closed: ["me"] }), []);
});

void test("each kind of turn offers its own buttons, and proof cannot be declined", () => {
  assert.deepEqual(DEBATE_TURN_BUTTONS.proof, ["add_proof"]);
  assert.deepEqual(DEBATE_TURN_BUTTONS.challenge, ["challenge", "concede"]);
  assert.deepEqual(DEBATE_TURN_BUTTONS.condition, ["challenge", "concede"]);
});

void test("the concede button names what the writer's post is", () => {
  assert.equal(postNoun([{ relation: "challenges" }]), "challenge");
  assert.equal(postNoun([{ relation: "no" }]), "argument");
  assert.equal(postNoun([{ relation: "supports" }]), "point");
  assert.equal(postNoun([{ relation: "condition" }]), "point");
});

void test("conceding closes the claim and everything that answers it", () => {
  const links: MapLink[] = [
    { fromId: "arg", toId: null, relation: "no" },
    { fromId: "mine", toId: "arg", relation: "challenges" },
    { fromId: "cond", toId: "mine", relation: "condition" },
    { fromId: "deep", toId: "cond", relation: "challenges" },
    { fromId: "back", toId: "arg", relation: "supports" },
  ];
  assert.deepEqual([...closedClaims(new Set(["mine"]), links)].sort(), [
    "cond",
    "deep",
    "mine",
  ]);
  assert.deepEqual([...closedClaims(new Set(), links)], []);
});

void test("a claim that also argues elsewhere stays open when one target closes", () => {
  const links: MapLink[] = [
    { fromId: "mine", toId: null, relation: "yes" },
    { fromId: "other", toId: null, relation: "yes" },
    { fromId: "reused", toId: "mine", relation: "supports" },
    { fromId: "reused", toId: "other", relation: "supports" },
    { fromId: "also", toId: "mine", relation: "challenges" },
    { fromId: "also", toId: null, relation: "no" },
  ];
  assert.deepEqual([...closedClaims(new Set(["mine"]), links)], ["mine"]);
});

void test("a circle of replies outside the conceded chain stays open", () => {
  const links: MapLink[] = [
    { fromId: "a", toId: "b", relation: "challenges" },
    { fromId: "b", toId: "a", relation: "challenges" },
    { fromId: "c", toId: "gone", relation: "challenges" },
  ];
  assert.deepEqual([...closedClaims(new Set(["gone"]), links)].sort(), [
    "c",
    "gone",
  ]);
});

void test("an argument's thread is every reply under it, at any depth", () => {
  const links: MapLink[] = [
    { fromId: "arg", toId: null, relation: "yes" },
    { fromId: "r1", toId: "arg", relation: "challenges" },
    { fromId: "r2", toId: "r1", relation: "condition" },
    { fromId: "r3", toId: "r2", relation: "supports" },
    { fromId: "arg", toId: "r3", relation: "challenges" },
    { fromId: "elsewhere", toId: "other", relation: "supports" },
  ];
  assert.deepEqual([...threadUnder("arg", links)].sort(), ["r1", "r2", "r3"]);
  assert.deepEqual([...threadUnder("r2", links)].sort(), ["arg", "r1", "r3"]);
});

void test("a reply must quote its target word for word", () => {
  const target = "The tax will cost California $25 billion as companies leave.";
  assert.ok(quotesTarget(target, "as companies leave"));
  assert.ok(quotesTarget(target, "  cost   California $25 billion "));
  assert.ok(quotesTarget(target, target));
  assert.equal(quotesTarget(target, "as companies stay"), false);
  assert.equal(quotesTarget(target, "the tax will cost"), false);
  assert.equal(quotesTarget(target, "   "), false);
});

void test("a post's parts are its sentences and the source it quotes", () => {
  assert.deepEqual(
    mindChangeParts({
      body: "The loss is under $1.5 billion a year. Is that close to $25 billion? No",
      quote: "some billionaires may  decide to leave",
    }),
    [
      "The loss is under $1.5 billion a year.",
      "Is that close to $25 billion?",
      "No",
      "some billionaires may decide to leave",
    ],
  );
  assert.deepEqual(
    mindChangeParts({ body: "这会减少收入。没有证据。", quote: null }),
    ["这会减少收入。", "没有证据。"],
  );
});

void test("a reader changes a writer's mind once per debate, and never their own", () => {
  const credits = mindChangeCredits([
    { authorId: "sam", userId: "pat", debateId: "bill1" },
    { authorId: "sam", userId: "pat", debateId: "bill1" },
    { authorId: "sam", userId: "pat", debateId: "bill2" },
    { authorId: "sam", userId: "lee", debateId: "bill1" },
    { authorId: "pat", userId: "sam", debateId: "bill1" },
    { authorId: "pat", userId: "pat", debateId: "bill1" },
    { authorId: null, userId: "pat", debateId: "bill1" },
  ]);
  assert.equal(credits.get("sam"), 3);
  assert.equal(credits.get("pat"), 1);
  assert.equal(credits.size, 2);
});

void test("a changed mind is a concession when its reader gave up a claim to that post", () => {
  const claims = [
    { authorId: "maya", withdrawnForId: "devons-challenge" },
    { authorId: "pat", withdrawnForId: null },
    { authorId: "lee", withdrawnForId: "another-post" },
  ];
  const by = (userId: string) =>
    changedByConceding({ claimId: "devons-challenge", userId }, claims);
  assert.equal(by("maya"), true);
  assert.equal(by("pat"), false);
  assert.equal(by("lee"), false);
});

void test("Billion suggests a fix for a draft about the person, a dismissal, a leap or a bare verdict", () => {
  const suggest = (text: string, targetName?: string) =>
    debateSuggestion({ text, kind: "challenged", targetName });
  assert.equal(
    suggest("Spoken like someone who lost money on crypto"),
    "person",
  );
  assert.equal(
    suggest("Sam just wants a reason to dodge this tax lol", "Sam T."),
    "person",
  );
  assert.equal(suggest("You people never read the bill"), "person");
  assert.equal(suggest("Cope."), "dismissal");
  assert.equal(suggest("ok boomer"), "dismissal");
  assert.equal(suggest("Surely smart contracts solve it"), "leap");
  assert.equal(suggest("Everyone knows this raises prices"), "leap");
  assert.equal(suggest("That's just wrong."), "bare");
  assert.equal(suggest("False"), "bare");
});

void test("a draft with a reason gets no suggestion, whichever side it takes", () => {
  const suggest = (text: string, targetName?: string) =>
    debateSuggestion({ text, kind: "challenged", targetName });
  assert.equal(
    suggest("His evidence comes from a source he profits from."),
    null,
  );
  assert.equal(
    suggest("That is wrong because the tax date was fixed on January 1."),
    null,
  );
  assert.equal(
    suggest("The same report puts the loss under $1 billion."),
    null,
  );
  // A name inside another word is not the person.
  assert.equal(
    suggest("Samples from the survey say otherwise.", "Sam T."),
    null,
  );
  assert.equal(suggest(""), null);
  // Asking for proof needs no reason of its own.
  assert.equal(debateSuggestion({ text: "Not true", kind: "proof" }), null);
});

void test("a quote, a link or a comparison counts as proof; a poll does not", () => {
  const bare = { quote: null, sourceUrl: null, attachment: null };
  assert.equal(hasProof(bare), false);
  assert.equal(hasProof({ ...bare, quote: "words in the bill" }), true);
  assert.equal(hasProof({ ...bare, sourceUrl: "https://example.com" }), true);
  assert.equal(hasProof({ ...bare, attachment: { type: "chart" } }), true);
  assert.equal(hasProof({ ...bare, attachment: { type: "poll" } }), false);
});

void test("a reason is common ground when a writer from the other side backs it", () => {
  const claims = [
    { id: "yes1", authorId: "ann", gone: null },
    { id: "no1", authorId: "ben", gone: null },
    { id: "back", authorId: "ben", gone: null },
    { id: "own", authorId: "ann", gone: null },
  ];
  const links = [
    { fromId: "yes1", toId: null, relation: "yes" as const },
    { fromId: "no1", toId: null, relation: "no" as const },
    // Ben argued no, and backs Ann's reason for yes.
    { fromId: "back", toId: "yes1", relation: "supports" as const },
    // Ann backing her own reason proves nothing.
    { fromId: "own", toId: "yes1", relation: "supports" as const },
  ];
  assert.deepEqual([...commonGround(claims, links)], ["yes1"]);
  // Once the backing is given up, the agreement goes with it.
  const gone = claims.map((c) =>
    c.id === "back" ? { ...c, gone: "given_up" as const } : c,
  );
  assert.equal(commonGround(gone, links).size, 0);
  // A writer who argued both answers is no one's opposite.
  const both = [
    ...links,
    { fromId: "back", toId: null, relation: "yes" as const },
  ];
  assert.equal(commonGround(claims, both).size, 0);
});

void test("a proof request stays in a conceded thread but stops asking", () => {
  const open = { unreadable: false, closed: false, proven: false };
  assert.equal(proofRequestStanding(open), "open");
  assert.equal(proofRequestStanding({ ...open, closed: true }), "closed");
});

void test("a proof request goes once it is answered or its claim can't be read", () => {
  const closed = { unreadable: false, closed: true, proven: false };
  assert.equal(proofRequestStanding({ ...closed, proven: true }), "gone");
  assert.equal(proofRequestStanding({ ...closed, unreadable: true }), "gone");
});
