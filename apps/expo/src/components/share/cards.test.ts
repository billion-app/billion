import assert from "node:assert/strict";
import test from "node:test";

import {
  clampAtWord,
  clampQuote,
  mindCard,
  questionCard,
  SIDE_QUOTE_CHARS,
} from "./cards";

type DebateView = Parameters<typeof questionCard>[0];
type Thread = Parameters<typeof mindCard>[0];
type Why = Parameters<typeof mindCard>[1];

const official = (side: "yes" | "no", body: string, id = side) => ({
  id,
  side,
  body,
  removed: false,
  author: {
    kind: "official" as const,
    name: side === "yes" ? "Prop 40 supporters" : "Prop 40 opponents",
    via: "official voter guide",
    url: "https://voterguide.sos.ca.gov/prop40",
  },
});

const person = (side: "yes" | "no", body: string) => ({
  id: `p-${side}`,
  side,
  body,
  removed: false,
  author: {
    kind: "person" as const,
    id: "u1",
    name: "Devon K.",
    isYou: false,
    checkPassedAt: null,
  },
});

const debate = (args: unknown[]) =>
  ({
    id: "d1",
    question: "Would Prop 40 bring California money, or cost it?",
    measure: {
      number: "40",
      title: "TAX ON BILLIONAIRES. INITIATIVE CONSTITUTIONAL AMENDMENT.",
      displayTitle: "Billionaire tax",
      electionDate: "2026-11-03",
    },
    arguments: args,
  }) as unknown as DebateView;

void test("the question card carries both official sides together", () => {
  const card = questionCard(
    debate([
      person("yes", "I think it helps."),
      official("no", "A study found the tax will cost California $25 billion."),
      official("yes", "It will raise about $100 billion."),
    ]),
  );
  assert.ok(card.sides);
  assert.equal(card.sides.yes.quote, "It will raise about $100 billion.");
  assert.equal(
    card.sides.no.quote,
    "A study found the tax will cost California $25 billion.",
  );
  assert.equal(card.sides.yes.via, "official voter guide");
});

void test("one side never travels alone", () => {
  assert.equal(
    questionCard(debate([official("yes", "It will raise money.")])).sides,
    null,
  );
  assert.equal(
    questionCard(
      debate([official("yes", "It will raise money."), person("no", "No.")]),
    ).sides,
    null,
  );
  const removedNo = { ...official("no", "It costs money."), removed: true };
  assert.equal(
    questionCard(debate([official("yes", "It raises money."), removedNo]))
      .sides,
    null,
  );
});

void test("both quotes get the same length budget", () => {
  const long = "word ".repeat(80);
  const card = questionCard(
    debate([official("yes", long), official("no", `${long} more`)]),
  );
  const yes = card.sides?.yes.quote ?? "";
  const no = card.sides?.no.quote ?? "";
  assert.ok(yes.length <= SIDE_QUOTE_CHARS + 1);
  assert.ok(no.length <= SIDE_QUOTE_CHARS + 1);
  assert.ok(yes.endsWith("…") && no.endsWith("…"));
});

void test("both side quotes end on a whole word", () => {
  const yesBody =
    "“But instead of prioritizing funding for critical services like police and fire, local politicians waste your money on their pet projects— then demand tax increases.”";
  const noBody =
    "“Prop. 43 makes it harder for you to fund critical services like police and fire departments, fix and repair local roads, staff our local schools or build affordable housing.”";
  const card = questionCard(
    debate([official("yes", yesBody), official("no", noBody)]),
  );
  for (const [body, quote] of [
    [yesBody, card.sides?.yes.quote ?? ""],
    [noBody, card.sides?.no.quote ?? ""],
  ] as const) {
    assert.ok(quote.endsWith("…"), quote);
    const words = new Set(body.split(/[\s“”]+/));
    const last = quote.slice(0, -1).split(" ").at(-1) ?? "";
    assert.ok(words.has(last), `"${last}" is a whole word of the quote`);
    assert.ok(quote.length <= SIDE_QUOTE_CHARS + 1);
  }
});

void test("a quote is cut at a word and loses the marks it brought", () => {
  assert.equal(clampQuote("“It will raise money.”"), "It will raise money.");
  assert.equal(
    clampQuote("The tax will cost California billions of dollars", 30),
    "The tax will cost California…",
  );
});

void test("a card header shortens at a word, never mid-word", () => {
  const kicker =
    "Priya S. · Prop 43 · Limits voters’ ability to raise revenues for local government services";
  const short = clampAtWord(kicker, 64);
  assert.ok(short.length <= 65, short);
  assert.ok(short.endsWith("…"), short);
  assert.ok(kicker.startsWith(short.slice(0, -1) + " "), short);
  assert.equal(
    clampAtWord("Prop 43 · Limits voters", 64),
    "Prop 43 · Limits voters",
  );
});

const thread = (source: unknown) =>
  ({
    debate: {
      id: "d1",
      question: "Can you move away to avoid the tax?",
      measure: {
        number: "40",
        title: "Billionaire tax",
        electionDate: "2026-11-03",
      },
    },
    post: { source },
  }) as unknown as Thread;

const change = (isYou: boolean, parts: unknown[]) => ({
  author: {
    kind: "person" as const,
    id: isYou ? "me" : "them",
    name: isYou ? "Alex M." : "Sam P.",
    isYou,
    checkPassedAt: null,
  },
  parts,
  note: null,
  createdAt: new Date(),
});

const source = {
  text: "“Tax obligation date” means January 1, 2026.",
  label: "Prop 40’s text",
};

void test("only your own mind change becomes a card", () => {
  const why = {
    mindChanges: [
      change(false, [{ type: "sentence", index: 0, text: "Theirs." }]),
    ],
  } as unknown as Why;
  assert.equal(mindCard(thread(source), why), null);
});

void test("a mind change card quotes what you chose and cites the source", () => {
  const why = {
    mindChanges: [
      change(false, [{ type: "sentence", index: 0, text: "Theirs." }]),
      change(true, [
        {
          type: "sentence",
          index: 1,
          text: "Who owes it was fixed on January 1.",
        },
        { type: "source", text: source.text },
      ]),
    ],
  } as unknown as Why;
  const card = mindCard(thread(source), why);
  assert.ok(card?.citation);
  assert.equal(card.name, "Alex M.");
  assert.equal(card.read, "Who owes it was fixed on January 1.");
  assert.deepEqual(card.citation, {
    label: "Prop 40’s text",
    text: "‘Tax obligation date’ means January 1, 2026.",
  });
});

void test("when the source is all you chose, it is the quote", () => {
  const why = {
    mindChanges: [change(true, [{ type: "source", text: source.text }])],
  } as unknown as Why;
  const card = mindCard(thread(source), why);
  assert.ok(card);
  assert.equal(card.read, "‘Tax obligation date’ means January 1, 2026.");
  assert.deepEqual(card.citation, { label: "Prop 40’s text", text: null });
});
