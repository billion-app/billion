import assert from "node:assert/strict";
import test from "node:test";

import { candidatePhoto, partyName } from "./candidate-photos";

void test("the voter guide's photo comes first", () => {
  const photo = candidatePhoto({
    name: "Xavier Becerra",
    officeSlug: "governor",
    photoUrl: "https://voterguide.sos.ca.gov/img/x.jpg",
  });
  assert.equal(photo?.url, "https://voterguide.sos.ca.gov/img/x.jpg");
});

void test("a lent photo always says who to credit and where it is from", () => {
  for (const [name, officeSlug] of [
    ["Xavier Becerra", "governor"],
    ["Steve Hilton", "governor"],
    ["Rob Bonta", "attorney-general"],
  ] as const) {
    const photo = candidatePhoto({ name, officeSlug });
    assert.ok(photo?.credit);
    assert.match(photo.page ?? "", /^https:\/\/commons\.wikimedia\.org\//);
  }
});

void test("a photo is lent only to the person and job it was chosen for", () => {
  assert.equal(
    candidatePhoto({ name: "Rob Bonta", officeSlug: "governor" }),
    undefined,
  );
});

void test("a party in capitals reads as ordinary words", () => {
  assert.equal(partyName("DEMOCRATIC"), "Democratic");
  assert.equal(partyName("PEACE AND FREEDOM"), "Peace And Freedom");
  assert.equal(partyName("Demócrata"), "Demócrata");
});
