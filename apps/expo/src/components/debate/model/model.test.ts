import assert from "node:assert/strict";
import test from "node:test";

import { CATALOG } from "~/i18n/app-strings";
import { ageOf, clampForMore, initials } from "./format";
import { chosenParts, mindChoices, toggleChoice } from "./mind-parts";
import {
  debateProblem,
  LOAD_FAILURE_COPY,
  loadFailure,
  problemCopy,
} from "./problems";
import {
  defaultQuote,
  quotedWords,
  rangeOfWords,
  wordsInRange,
  wordTokens,
} from "./quote-words";
import { gist, quietLines, threadRows } from "./thread";

const coded = (message: string, code?: string) =>
  Object.assign(new Error(message), { data: code ? { code } : null });

void test("server rules read as their own copy; unknown messages don't", () => {
  for (const code of ["CHECK_REQUIRED", "QUOTE_MISMATCH", "SCREENSHOT_CAP"])
    assert.ok(
      problemCopy(debateProblem(coded(code, "BAD_REQUEST"))) in CATALOG,
      code,
    );
  assert.deepEqual(debateProblem(coded("SOURCE_MISMATCH", "BAD_REQUEST")), {
    kind: "unknown",
  });
  assert.deepEqual(debateProblem(coded("ASK_PROOF_CAP", "TOO_MANY_REQUESTS")), {
    kind: "rule",
    code: "ASK_PROOF_CAP",
  });
  assert.equal(
    problemCopy(debateProblem(coded("CHECK_REQUIRED"))),
    "debate.problem.checkRequired",
  );
  assert.equal(debateProblem(coded("Network request failed")).kind, "offline");
  assert.equal(
    debateProblem(coded("UNAUTHORIZED", "UNAUTHORIZED")).kind,
    "signedOut",
  );
  assert.equal(
    debateProblem(coded("Something odd", "INTERNAL_SERVER_ERROR")).kind,
    "unknown",
  );
  assert.equal(debateProblem("not an error").kind, "unknown");
});

void test("clamped words leave room for an inline more on the last line", () => {
  const lines = [
    "I work at a community clinic in the ",
    "Central Valley, so I want to walk through ",
    "what this would mean for a place like ",
    "ours. We already spend most of our money ",
    "on staff.",
  ];
  assert.equal(clampForMore(lines.slice(0, 4), 4), null);
  const clamped = clampForMore(lines, 4);
  assert.ok(clamped);
  assert.ok(clamped.startsWith("I work at a community clinic in the Central"));
  assert.ok(clamped.endsWith("ours. We already spend most"), clamped);
  assert.equal(
    clampForMore(["one, two, three, four, five, ", "six"], 1),
    "one, two, three",
  );
  assert.equal(
    clampForMore(["taxes had before 2017. Cities still get ", "more"], 1),
    "taxes had before 2017",
    "a sentence's own full stop doesn't sit before the ellipsis",
  );
});

void test("a failed load says offline only when the phone has no network", () => {
  const network = coded("Network request failed");
  assert.equal(loadFailure(network, true), "offline");
  assert.equal(loadFailure(network, false), "unreachable");
  assert.equal(
    problemCopy(debateProblem(network)),
    "debate.problem.unreachable",
  );
  assert.equal(
    problemCopy(debateProblem(network), true),
    "debate.problem.offline",
  );
  assert.equal(loadFailure(coded("NOT_FOUND", "NOT_FOUND"), false), "notFound");
  assert.equal(
    loadFailure(coded("Something odd", "INTERNAL_SERVER_ERROR"), false),
    "failed",
  );
  for (const key of Object.values(LOAD_FAILURE_COPY))
    assert.ok(key in CATALOG, key);
});

void test("Changed my mind offers each sentence and the source, in the post's order", () => {
  const choices = mindChoices(
    "The state's budget analyst also expects some loss. People move away!",
    {
      text: "Some billionaires may decide to leave.",
      label: "State budget analyst",
    },
  );
  assert.deepEqual(
    choices.map((c) => c.text),
    [
      "The state's budget analyst also expects some loss.",
      "People move away!",
      "Some billionaires may decide to leave.",
    ],
  );
  let chosen = toggleChoice(new Set(), "source");
  chosen = toggleChoice(chosen, "s0");
  chosen = toggleChoice(toggleChoice(chosen, "s1"), "s1");
  assert.deepEqual(chosenParts(choices, chosen), [
    { type: "sentence", index: 0 },
    { type: "source" },
  ]);
  assert.equal(mindChoices("One sentence only", null).length, 1);
});

void test("a quote snaps to whole words and leaves out the punctuation around them", () => {
  const text =
    "“A study found the tax will cost California $25 billion as the tax drives companies out-of-state.”";
  const tokens = wordTokens(text);
  const range = rangeOfWords(text, tokens, 10, 14);
  assert.equal(quotedWords(text, range).text, "as the tax drives companies");
  const whole = rangeOfWords(text, tokens, tokens.length - 1, 0);
  assert.equal(
    quotedWords(text, whole).text,
    "A study found the tax will cost California $25 billion as the tax drives companies out-of-state.",
  );
  assert.deepEqual(wordsInRange(tokens, range), { from: 10, to: 14 });
  assert.equal(
    quotedWords(
      "The state also expects some loss when people move away:",
      rangeOfWords(
        "The state also expects some loss when people move away:",
        wordTokens("The state also expects some loss when people move away:"),
        4,
        9,
      ),
    ).text,
    "some loss when people move away",
  );
});

void test("a composer starts on the target's first sentence", () => {
  const text = "Only if courts keep that date. Prop 42 bans retroactive taxes.";
  assert.equal(
    quotedWords(text, defaultQuote(text)).text,
    "Only if courts keep that date.",
  );
  assert.equal(
    quotedWords("“Vote yes”", defaultQuote("“Vote yes”")).text,
    "Vote yes",
  );
});

const reply = (
  id: string,
  parent: string,
  extra: Partial<{
    kind: "challenge" | "condition" | "ask_proof" | "back_up";
    resolution: "accepted" | "no_proof" | "answered" | null;
    body: string;
    name: string;
  }> = {},
) => ({
  id,
  kind: extra.kind ?? "back_up",
  body: extra.body ?? "Words.",
  removed: false,
  resolution: extra.resolution ?? null,
  target: { postId: parent },
  author: { kind: "person", name: extra.name ?? id.toUpperCase() },
});

void test("a thread puts each reply under what it answers, oldest first", () => {
  const rows = threadRows(
    [
      reply("a", "root"),
      reply("b", "a"),
      reply("c", "root"),
      reply("d", "b"),
      reply("e", "gone"),
    ],
    "root",
  );
  assert.deepEqual(
    rows.map((r) => [r.reply.id, r.depth, r.answers]),
    [
      ["a", 0, null],
      ["b", 1, null],
      ["d", 1, "B"],
      ["c", 0, null],
      ["e", 0, null],
    ],
  );
});

void test("settled requests leave a quiet line on the post they were about", () => {
  const replies = [
    reply("c", "p", {
      kind: "condition",
      resolution: "accepted",
      body: "Only if courts keep that date. Prop 42 could move it.",
    }),
    reply("a", "p", { kind: "ask_proof", resolution: "no_proof" }),
    reply("x", "p", {
      kind: "challenge",
      resolution: "accepted",
      name: "Sam T.",
    }),
    reply("open", "p", { kind: "ask_proof" }),
    reply("elsewhere", "q", { kind: "condition", resolution: "accepted" }),
  ];
  assert.deepEqual(quietLines("p", replies), [
    {
      kind: "conditionAccepted",
      id: "c",
      text: "Only if courts keep that date",
    },
    { kind: "noProof", id: "a" },
    { kind: "challengeAccepted", id: "x", name: "Sam T." },
  ]);
  const pending = quietLines("p", replies, (r) =>
    r.id === "open" ? "no_proof" : r.resolution,
  );
  assert.equal(pending.filter((l) => l.kind === "noProof").length, 2);
  assert.equal(gist("No full stop here"), "No full stop here");
});

void test("names become initials and times become their largest unit", () => {
  assert.equal(initials("Ken L."), "KL");
  assert.equal(initials("Priya"), "P");
  const now = new Date("2026-12-09T12:00:00Z");
  assert.deepEqual(ageOf(new Date("2026-12-09T11:59:40Z"), now), {
    unit: "now",
  });
  assert.deepEqual(ageOf(new Date("2026-12-09T11:20:00Z"), now), {
    unit: "minutes",
    count: 40,
  });
  assert.deepEqual(ageOf(new Date("2026-12-06T10:00:00Z"), now), {
    unit: "days",
    count: 3,
  });
  assert.deepEqual(ageOf(new Date("2026-11-20T10:00:00Z"), now), {
    unit: "weeks",
    count: 2,
  });
});
