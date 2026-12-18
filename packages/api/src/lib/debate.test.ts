import assert from "node:assert/strict";
import test from "node:test";

import type { DebateRecord, MapClaim, MapLink, Rankable } from "./debate";
import {
  backedClaims,
  billPassages,
  claimStatuses,
  commonGround,
  compareClaims,
  controversy,
  debateOpen,
  EMPTY_RECORD,
  findClashes,
  hasProof,
  isModerator,
  isSourceUrl,
  openChallenges,
  pollShares,
  quoteAppears,
  screenText,
  waitingOn,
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

void test("moderators are only the emails the deployment lists", () => {
  const env = { DEBATE_MODERATORS: " Mod@Example.com, other@example.com ," };
  assert.equal(isModerator("mod@example.com", env), true);
  assert.equal(isModerator("OTHER@example.com", env), true);
  assert.equal(isModerator("someone@example.com", env), false);
  // A part of an address is not the address.
  assert.equal(isModerator("example.com", env), false);
  assert.equal(isModerator("mod@example.com.evil.test", env), false);
  assert.equal(isModerator(null, env), false);
  assert.equal(isModerator("", env), false);
  assert.equal(isModerator("mod@example.com", {}), false);
  assert.equal(
    isModerator("mod@example.com", { DEBATE_MODERATORS: "" }),
    false,
  );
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
  assert.deepEqual(waitingOn(new Set(["a"]), links, statuses), []);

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

void test("a turn lasts until the challenge is answered", () => {
  const mine = new Set(["me"]);
  const challenged = [
    { fromId: "them", toId: "me", relation: "challenges" as const },
  ];
  assert.equal(
    waitingOn(mine, challenged, claimStatuses(claims("me", "them"), challenged))
      .length,
    1,
  );
  const answered = [
    ...challenged,
    { fromId: "reply", toId: "them", relation: "challenges" as const },
  ];
  assert.equal(
    waitingOn(
      mine,
      answered,
      claimStatuses(claims("me", "them", "reply"), answered),
    ).length,
    0,
  );
  const gaveUp = claimStatuses(
    [{ id: "me", gone: "given_up" }, ...claims("them")],
    challenged,
  );
  assert.equal(waitingOn(mine, challenged, gaveUp).length, 0);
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
