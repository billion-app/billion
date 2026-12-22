import assert from "node:assert/strict";
import test from "node:test";
import { APICallError } from "ai";
import { MockLanguageModelV3 } from "ai/test";

import {
  CourtBriefRecordSchema,
  parseCourtBriefRecord,
} from "@acme/validators";

import {
  courtProceeding,
  generateCourtBrief,
  validateCourtBrief,
} from "./court-brief.js";
import {
  emergency,
  emergencyOutput,
  fixtureModel,
  merits,
  meritsOutput,
  pending,
  pendingOutput,
  point,
  separate,
  separateOutput,
} from "./fixtures/court-brief-fixtures.js";
import { AIRateLimitError, setRateLimitHit } from "./text-generation.js";

void test("26A305 stays interim; merits and separately published opinions validate with document hashes", () => {
  const order = validateCourtBrief(emergencyOutput, emergency, "fixture");
  assert.equal(order.proceeding, "emergency_order");
  assert.equal(order.verifiedQuotes, 1);
  assert.match(order.unknowns[0]!, /does not finally resolve/);
  assert.deepEqual(
    order.opinions.map((opinion) => opinion.kind),
    ["concurrence", "dissent"],
  );
  assert.match(
    order.terms.find((term) => term.term === "stay")?.plain ?? "",
    /temporary pause/i,
  );
  assert.equal(
    validateCourtBrief(meritsOutput, merits, "fixture").proceeding,
    "merits_opinion",
  );
  const opinions = validateCourtBrief(separateOutput, separate, "fixture");
  assert.equal(opinions.sources.length, 3);
  assert.equal(opinions.verifiedQuotes, 3);
  assert.notEqual(
    opinions.sources[1]?.contentHash,
    opinions.sources[2]?.contentHash,
  );
  assert.throws(
    () =>
      validateCourtBrief(
        { ...emergencyOutput, reasoning: meritsOutput.reasoning },
        emergency,
        "fixture",
      ),
    /merits holding/,
  );
});

void test("pending criminal dockets are distinct from decided court opinions", () => {
  const data = {
    ...emergency.data,
    caseNumber: "2626CR000731",
    status: "Pending",
    fullText: "Charges (allegations, not findings):\n- Charge 1",
  };
  assert.equal(courtProceeding(data), "unknown");
  const brief = validateCourtBrief(
    emergencyOutput,
    {
      ...emergency,
      data,
    },
    "fixture",
  );
  assert.equal(brief.decisionDate, null);
  assert.equal(brief.proceeding, "unknown");
  assert.equal(brief.criminalCaseStatus, "Pending");
  assert.equal(
    brief.latestDocketDate,
    emergency.data.filedDate?.toISOString().slice(0, 10),
  );
  const disposed = validateCourtBrief(
    emergencyOutput,
    { ...emergency, data: { ...data, status: "Disposed" } },
    "fixture",
  );
  assert.equal(disposed.criminalCaseStatus, "Disposed");
  assert.equal(disposed.decisionDate, null);
});

void test("unknown evidence remains sparse; unknown citations fail and unverifiable or wrong-document quotes are removed", () => {
  const sparse = validateCourtBrief(
    {
      ...emergencyOutput,
      takeaway: {
        text: "A stay request was denied.",
        documentIds: ["document-1"],
        quote: null,
      },
      action: {
        text: "The stay request was denied.",
        documentIds: ["document-1"],
        quote: null,
      },
      posture:
        "The short record does not establish the underlying case or scope of the request.",
      questions: [],
      reasoning: [],
      effects: [],
      opinions: [],
      unknowns: [
        "The short record does not explain the denial or resolve the underlying merits.",
      ],
    },
    {
      ...emergency,
      data: {
        ...emergency.data,
        caseNumber: "TEST-unknown",
        status: null,
        fullText: "The application for stay is denied.",
      },
    },
    "fixture",
  );
  assert.equal(sparse.proceeding, "unknown");
  assert.equal(sparse.opinions.length, 0);
  assert.deepEqual(
    sparse.terms.map((term) => term.term),
    ["stay", "merits"],
  );
  const unmatchedTerm = validateCourtBrief(
    {
      ...emergencyOutput,
      terms: [
        ...emergencyOutput.terms,
        {
          term: "writ of certiorari",
          plain: "A request for Supreme Court review.",
        },
      ],
    },
    emergency,
    "fixture",
  );
  assert.equal(
    unmatchedTerm.terms.some((term) => term.term === "writ of certiorari"),
    false,
  );
  const invalid = structuredClone(separateOutput);
  invalid.opinions[0]!.quote!.documentId = "document-3";
  invalid.action.quote!.text =
    "The judgment was unanimously affirmed by all nine Justices.";
  const verified = validateCourtBrief(invalid, separate, "fixture");
  assert.equal(verified.action.quote, null);
  assert.equal(verified.opinions[0]?.quote, null);
  assert.equal(verified.verifiedQuotes, 1);
  const fragment = {
    ...meritsOutput,
    action: {
      ...meritsOutput.action,
      quote: {
        text: "The judgment of the Court of Appeal",
        documentId: "document-1",
        locator: null,
      },
    },
  };
  assert.equal(
    validateCourtBrief(fragment, merits, "fixture").action.quote,
    null,
  );
  assert.throws(
    () =>
      validateCourtBrief(
        {
          ...emergencyOutput,
          action: { ...emergencyOutput.action, documentIds: ["invented"] },
        },
        emergency,
        "fixture",
      ),
    /unknown document/,
  );
  const record = validateCourtBrief(emergencyOutput, emergency, "fixture");
  assert.equal(parseCourtBriefRecord(record, "stale"), null);
  assert.equal(
    parseCourtBriefRecord({ ...record, version: 999 }, emergency.contentHash),
    null,
  );
  assert.equal(
    parseCourtBriefRecord(
      { ...record, generatorVersion: "old" },
      emergency.contentHash,
    ),
    null,
  );
  assert.equal(parseCourtBriefRecord({}, emergency.contentHash), null);
});

void test("real structured generation retries invalid output once and remains retryable after two failures", async () => {
  const model = fixtureModel([{}, emergencyOutput]);
  const brief = await generateCourtBrief(emergency, model);
  assert.equal(brief?.proceeding, "emergency_order");
  assert.equal(model.doGenerateCalls.length, 2);
  assert.equal(brief?.modelVersion, "fixture:court-brief-test");
  const invalid = fixtureModel([{}, {}]);
  assert.equal(await generateCourtBrief(emergency, invalid), null);
  assert.equal(invalid.doGenerateCalls.length, 2);
});

void test("a citation-validation retry names the exact allowed document IDs", async () => {
  const model = fixtureModel([
    {
      ...emergencyOutput,
      action: {
        ...emergencyOutput.action,
        documentIds: ["document-999"],
      },
    },
    emergencyOutput,
  ]);

  const brief = await generateCourtBrief(emergency, model);
  assert.ok(brief);
  assert.equal(model.doGenerateCalls.length, 2);
  const retryPrompt = JSON.stringify(model.doGenerateCalls[1]?.prompt);
  assert.match(retryPrompt, /previous output failed validation/i);
  assert.match(retryPrompt, /only these exact document IDs: document-1/);
  assert.doesNotMatch(retryPrompt, /document-999/);
});

void test("structured generation falls through to the next provider and records its provenance", async () => {
  const invalid = fixtureModel([{}]);
  const valid = fixtureModel([emergencyOutput], {
    provider: "local",
    modelId: "court-brief-local",
  });
  const brief = await generateCourtBrief(emergency, [invalid, valid]);

  assert.equal(invalid.doGenerateCalls.length, 1);
  assert.equal(valid.doGenerateCalls.length, 1);
  assert.equal(brief?.modelVersion, "local:court-brief-local");
});

void test("rate limiting defers the item and stops further provider calls", async () => {
  const model = new MockLanguageModelV3({
    doGenerate: async () => {
      throw new APICallError({
        message: "rate limit",
        url: "https://example.org",
        requestBodyValues: {},
        statusCode: 429,
        isRetryable: false,
      });
    },
  });
  try {
    await assert.rejects(
      generateCourtBrief(emergency, model),
      AIRateLimitError,
    );
    assert.equal(model.doGenerateCalls.length, 1);
    await assert.rejects(
      generateCourtBrief(emergency, model),
      AIRateLimitError,
    );
    assert.equal(model.doGenerateCalls.length, 1);
  } finally {
    setRateLimitHit(false);
  }
});

void test("rate-limited court provider falls through and records fallback provenance", async () => {
  const limited = new MockLanguageModelV3({
    doGenerate: async () => {
      throw new APICallError({
        message: "rate limit",
        url: "https://example.org",
        requestBodyValues: {},
        statusCode: 429,
        isRetryable: false,
      });
    },
  });
  const valid = fixtureModel([emergencyOutput], {
    provider: "fallback",
    modelId: "gpt-6-luna",
  });
  try {
    const brief = await generateCourtBrief(emergency, [limited, valid]);
    assert.equal(brief?.modelVersion, "fallback:gpt-6-luna");
    assert.equal(limited.doGenerateCalls.length, 1);
    assert.equal(valid.doGenerateCalls.length, 1);
    assert.ok(
      await generateCourtBrief(emergency, fixtureModel([emergencyOutput])),
    );
  } finally {
    setRateLimitHit(false);
  }
});

void test("a granted case is framed as the question the Court will decide, never a ruling", async () => {
  const brief = validateCourtBrief(pendingOutput, pending, "fixture");
  assert.equal(brief.proceeding, "unknown");
  assert.equal(brief.pendingReview, "granted");
  assert.equal(brief.decisionDate, null);
  assert.equal(brief.verifiedQuotes, 1);
  const claims = {
    holding: {
      reasoning: [
        { ...point("The Court held the suits are barred."), kind: "holding" },
      ],
    },
    "court reasoning": {
      reasoning: [
        {
          ...point("The Court said the suits are barred."),
          kind: "court_reasoning",
        },
      ],
    },
    "a separate opinion": { opinions: emergencyOutput.opinions },
    "an ordered effect": {
      effects: [
        {
          ...point("The suits end."),
          group: "Colorado towns",
          certainty: "court_order",
        },
      ],
    },
  };
  // One stray point costs that point, not the whole brief.
  const strays = validateCourtBrief(
    { ...pendingOutput, ...Object.assign({}, ...Object.values(claims)) },
    pending,
    "fixture",
  );
  assert.deepEqual(strays.reasoning, []);
  assert.deepEqual(strays.opinions, []);
  assert.deepEqual(
    strays.effects.map((effect) => [effect.text, effect.certainty]),
    [["The suits end.", "possible_effect"]],
  );
  assert.equal(strays.takeaway.text, pendingOutput.takeaway.text);
  for (const [name, change] of Object.entries(claims)) {
    assert.throws(
      () =>
        CourtBriefRecordSchema.parse({
          ...validateCourtBrief(pendingOutput, pending, "fixture"),
          ...change,
        }),
      /has not decided/,
      name,
    );
  }
  const partyClaims = {
    reasoning: [
      {
        ...point("The oil companies say federal law blocks the suits."),
        kind: "party_argument",
      },
    ],
    effects: [
      {
        ...point("Colorado towns could lose their suits."),
        group: "Colorado towns",
        certainty: "possible_effect",
      },
    ],
  } as const;
  assert.equal(
    validateCourtBrief({ ...pendingOutput, ...partyClaims }, pending, "fixture")
      .pendingReview,
    "granted",
  );
  const model = fixtureModel([pendingOutput]);
  await generateCourtBrief(pending, model);
  const prompt = JSON.stringify(model.doGenerateCalls[0]?.prompt);
  assert.match(prompt, /agreed to hear this case and has not decided it/);
  assert.match(prompt, /Never state or predict an outcome/);
  assert.doesNotMatch(prompt, /relief granted or denied/);
});
