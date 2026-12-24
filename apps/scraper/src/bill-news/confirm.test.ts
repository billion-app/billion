import assert from "node:assert/strict";
import test from "node:test";

import { fixtureModel } from "../utils/ai/fixtures/court-brief-fixtures.js";
import { buildConfirmPrompt, confirmBill } from "./confirm.js";
import { federal, story, texas } from "./test-helpers.js";

const mention = {
  story: story("Texas bill would end red light cameras", 1),
  billName: "",
  about: "The bill would end red light cameras.",
};
const candidates = [
  texas("HB 271", "Relating to red light camera enforcement."),
  federal("HR", "5", "To end camera enforcement on highways."),
];
const answering = (billId: number) => [
  {
    model: fixtureModel([{ whyItFits: "x", billId }]),
    modelVersion: "fixture",
  },
];

void test("the model's pick is one of the bills it was shown, or none", async () => {
  assert.equal(
    (await confirmBill(mention, candidates, answering(1)))?.billNumber,
    "TX HB 271 (90R)",
  );
  assert.equal(await confirmBill(mention, candidates, answering(0)), null);
  assert.equal(await confirmBill(mention, candidates, answering(3)), null);
  assert.equal(await confirmBill(mention, candidates, answering(1.5)), null);
});

void test("the model is shown the story and every candidate under the id it must answer with", () => {
  const prompt = buildConfirmPrompt(mention, candidates);
  const bills = JSON.parse(
    prompt.slice(prompt.indexOf("Bills (JSON):") + "Bills (JSON):".length),
  ) as { id: number; billNumber: string }[];
  assert.deepEqual(
    bills.map(({ id, billNumber }) => [id, billNumber]),
    [
      [1, "TX HB 271 (90R)"],
      [2, "H.R. 5"],
    ],
  );
  assert.ok(prompt.includes(mention.story.headline));
  assert.match(prompt, /A wrong pick is worse than no pick/);
});

void test("no model answering is an error, not a no", async () => {
  await assert.rejects(
    confirmBill(mention, candidates, []),
    /No model could confirm/,
  );
});
