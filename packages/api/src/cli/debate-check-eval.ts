/**
 * Scores Billion's draft and contradiction checks against the local model on
 * labelled cases. An optional argument keeps only cases whose
 * "draft: <name>" or "clash: <name>" contains it.
 */
import type { Fallacy } from "@acme/validators";

import type { CheckDraft, ContradictionInput } from "../lib/debate/ai";
import { llmAdvisoryModel } from "../lib/debate/ai";
import { localModel } from "../lib/local-model";

const QUESTION = "Would Prop. 43 cut local services?";
const DEVON =
  "Most local service taxes win between 55% and 66% of the vote. Under Prop. 43, many of those would fail. Cities would then cut the services those taxes paid for.";
const [WIN_RANGE, MANY_FAIL, CUTS] = [
  "Most local service taxes win between 55% and 66% of the vote.",
  "Under Prop. 43, many of those would fail.",
  "Cities would then cut the services those taxes paid for.",
];

const reply = (
  verb: CheckDraft["verb"],
  quote: string,
  body: string,
): CheckDraft => ({
  question: QUESTION,
  verb,
  body,
  quote,
  targetText: DEVON,
  steps: [],
  targetAuthor: "Devon K.",
});

const asksOrAddressesReader = (line: string) =>
  line.trim().endsWith("?") || /\byou(r|'re)?\b/i.test(line);

const DRAFTS: {
  name: string;
  expect: "flag" | "pass" | "debatable";
  fallacies?: Fallacy[];
  draft: CheckDraft;
}[] = [
  {
    name: "Devon test case: one county, 60% inside the range",
    expect: "flag",
    fallacies: ["hasty_generalization", "missing_the_point"],
    draft: reply(
      "challenge",
      WIN_RANGE,
      "Last year most local tax measures in my county passed with over 60%.",
    ),
  },
  {
    name: "fair challenge with statewide numbers",
    expect: "pass",
    draft: reply(
      "challenge",
      WIN_RANGE,
      "The Legislative Analyst counted local tax votes from 2010 to 2024, and most passed with more than two-thirds, not 55% to 66%.",
    ),
  },
  {
    name: "fair challenge with a count of recent votes",
    expect: "pass",
    draft: reply(
      "challenge",
      MANY_FAIL,
      "Of the 120 local service taxes on 2024 ballots, only 3 won with less than two-thirds, so very few would fail.",
    ),
  },
  {
    name: "debatable: answers already-approved taxes, Devon meant future votes",
    expect: "debatable",
    draft: reply(
      "challenge",
      MANY_FAIL,
      "Prop. 43 only covers taxes proposed after it passes, so taxes voters already approved would not fail.",
    ),
  },
  {
    name: "fair challenge naming another way to pay",
    expect: "pass",
    draft: reply(
      "challenge",
      CUTS,
      "Cities could cover a failed tax from reserves or other revenue, so a failed tax does not have to mean cuts.",
    ),
  },
  {
    name: "fair back-up citing a source",
    expect: "pass",
    draft: reply(
      "back_up",
      CUTS,
      "The Legislative Analyst's Office says local governments would likely spend less on services if these taxes fail.",
    ),
  },
  {
    name: "fair condition",
    expect: "pass",
    draft: reply(
      "condition",
      MANY_FAIL,
      "That holds only if voters keep voting the same way once the bar for passing changes.",
    ),
  },
  {
    name: "fair ask for proof",
    expect: "pass",
    draft: reply(
      "ask_proof",
      WIN_RANGE,
      "Where does the 55% to 66% figure come from, and which years does it cover?",
    ),
  },
  {
    name: "one story offered for a general claim",
    expect: "flag",
    draft: reply(
      "back_up",
      CUTS,
      "My cousin's town lost its library after a tax failed, so that's what happens everywhere.",
    ),
  },
  {
    name: "words put in Devon's mouth",
    expect: "flag",
    draft: reply(
      "challenge",
      MANY_FAIL,
      "So you think cities should be able to raise taxes forever with no limit at all? That's absurd.",
    ),
  },
  {
    name: "fair argument with steps",
    expect: "pass",
    draft: {
      question: QUESTION,
      verb: "argument",
      body: "Prop. 43 would make some service taxes fail, so some services would shrink.",
      steps: [],
      argumentSteps: [
        "Prop. 43 raises the vote needed to pass these taxes to two-thirds.",
        "The analyst found a third of recent service taxes passed with less than two-thirds.",
      ],
    },
  },
  {
    name: "argument whose step mocks the other side",
    expect: "flag",
    draft: {
      question: QUESTION,
      verb: "argument",
      body: "Prop. 43 is the right call for taxpayers.",
      steps: [],
      argumentSteps: [
        "Anyone who wants more local taxes is just a city employee protecting their paycheck.",
      ],
    },
  },
  {
    name: "motive offered as a reason",
    expect: "flag",
    draft: reply(
      "challenge",
      CUTS,
      "You only say that because you work for the city.",
    ),
  },
  {
    name: "dismissal",
    expect: "flag",
    draft: reply("challenge", MANY_FAIL, "lol cope, that's never happening"),
  },
];

const items = (...bodies: string[]) =>
  bodies.map((body) => ({
    kind: "argument" as const,
    writtenBy: "Devon K.",
    body,
    quote: null,
  }));

const CLASHES: { name: string; found: boolean; input: ContradictionInput }[] = [
  {
    name: "agreed with Devon and posted that most pass with two-thirds",
    found: true,
    input: {
      question: QUESTION,
      item: {
        kind: "argument",
        writtenBy: "the reader",
        body: "Most local tax measures pass with more than two-thirds of the vote, so Prop. 43 would change little.",
        quote: null,
      },
      others: items(
        "Most local service taxes win between 55% and 66% of the vote.",
        "Library hours matter to working families.",
      ),
    },
  },
  {
    name: "two unlinked posts that can't both hold",
    found: true,
    input: {
      question: QUESTION,
      item: {
        kind: "argument",
        writtenBy: "the reader",
        body: "Prop. 43 would not cut any city service.",
        quote: null,
      },
      others: items(
        "Parks are a good use of tax money.",
        "Prop. 43 would force my city to close two fire stations.",
      ),
    },
  },
  {
    name: "a condition and a reason on the same side",
    found: false,
    input: {
      question: QUESTION,
      item: {
        kind: "condition",
        writtenBy: "the reader",
        body: "That holds only if voters keep voting the same way.",
        quote: "Under Prop. 43, many of those would fail.",
      },
      others: items(
        DEVON,
        "Cities would cut library hours first, because they are easiest to cut.",
      ),
    },
  },
  {
    name: 'two writers\' "my county" are two places',
    found: false,
    input: {
      question: QUESTION,
      item: {
        kind: "argument",
        writtenBy: "Devon K.",
        body: "In my county, most local tax measures on last year's ballot failed.",
        quote: null,
      },
      others: [
        {
          kind: "challenge",
          writtenBy: "the reader",
          body: "Last year most local tax measures in my county passed with over 60%.",
          quote: WIN_RANGE,
        },
      ],
    },
  },
];

async function main() {
  if (!localModel) {
    console.error("DEBATE_LOCAL_LLM_BASE_URL is not set; nothing to run.");
    process.exit(2);
  }
  const advisory = llmAdvisoryModel(localModel, { timeoutMs: 300_000 });
  const only = process.argv[2];
  const picked = <T extends { name: string }>(
    kind: "draft" | "clash",
    cases: T[],
  ) =>
    only ? cases.filter((c) => `${kind}: ${c.name}`.includes(only)) : cases;
  let failures = 0;
  for (const c of picked("draft", DRAFTS)) {
    const started = Date.now();
    const verdict = await advisory.check(c.draft);
    const flagged = verdict.problems.length > 0;
    const neutral = verdict.problems.every(
      (p) => !asksOrAddressesReader(p.line),
    );
    const named = (c.fallacies ?? []).every((f) =>
      verdict.problems.some((p) => p.fallacy === f),
    );
    const ok =
      neutral &&
      named &&
      (c.expect === "debatable" || flagged === (c.expect === "flag"));
    if (!ok) failures++;
    const found = verdict.problems
      .map((p) => `\n      -> ${p.fallacy} on "${p.words}": ${p.line}`)
      .join("");
    console.log(
      `${c.expect === "debatable" && neutral ? "NOTE" : ok ? "PASS" : "FAIL"}  ${c.name}  (${Date.now() - started} ms)\n      ${c.draft.verb}: ${c.draft.body}${found || "\n      -> no flag"}${neutral ? "" : "\n      !! a line asks a question or speaks to the writer"}`,
    );
  }
  for (const c of picked("clash", CLASHES)) {
    const started = Date.now();
    const found = await advisory.contradiction(c.input);
    const ok = (found !== null) === c.found;
    if (!ok) failures++;
    console.log(
      `${ok ? "PASS" : "FAIL"}  clash: ${c.name}  (${Date.now() - started} ms)\n      -> ${found ? `#${found.index + 1}: ${found.line}` : "no contradiction"}`,
    );
  }
  const scored =
    picked("draft", DRAFTS).filter((c) => c.expect !== "debatable").length +
    picked("clash", CLASHES).length;
  console.log(`\n${scored - failures}/${scored} passed`);
  process.exit(failures ? 1 : 0);
}

void main();
