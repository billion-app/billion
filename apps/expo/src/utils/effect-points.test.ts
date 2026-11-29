import assert from "node:assert/strict";
import test from "node:test";

import { effectPoints } from "./effect-points";

const SAMPLE =
  "Their executive incentive structures must deny the CEO all short-term bonus in a fatal-fire year and, for large utilities, presume 35% of each executive’s incentive pay is denied. Utilities in the Continuation Account would have fast-pay settlements paid from the account; nonparticipants would **pay fast-pay settlements themselves**.";

void test("each idea becomes a point, without losing a word", () => {
  const points = effectPoints(SAMPLE);

  assert.equal(points.length, 3);
  assert.equal(
    points[2]?.text,
    "Nonparticipants would **pay fast-pay settlements themselves**.",
  );
  const words = (text: string) =>
    text.toLocaleLowerCase().replace(/[.;]/gu, "");
  assert.equal(words(points.map((p) => p.text).join(" ")), words(SAMPLE));
});

void test("only a figure in the words is drawn", () => {
  const [first, second] = effectPoints(SAMPLE);

  assert.deepEqual(first?.figure, {
    kind: "percent",
    value: 35,
    text: "35%",
  });
  assert.equal(second?.figure, undefined);
  assert.deepEqual(
    effectPoints("It would add $1.5 billion in bonds.")[0]?.figure,
    {
      kind: "money",
      text: "$1.5 billion",
    },
  );
  assert.equal(effectPoints("Costs could rise 140%.")[0]?.figure, undefined);
});

void test("shortened words do not end a point", () => {
  const points = effectPoints(
    "Voters would see it on the Nov. 3 ballot in the U.S. House race.",
  );

  assert.equal(points.length, 1);
});

void test("a bold phrase stays whole", () => {
  const points = effectPoints(
    "The bill would **pause new fees. Existing fees stay** until a review.",
  );

  assert.equal(points.length, 1);
});

void test("Chinese sentences break on their own full stops", () => {
  const points = effectPoints("公用事业公司需要支付35%。其他公司自行支付。");

  assert.equal(points.length, 2);
  assert.equal(points[0]?.figure?.text, "35%");
});
