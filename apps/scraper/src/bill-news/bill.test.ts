import assert from "node:assert/strict";
import test from "node:test";

import { headlineWrites, parseIdentifierFor, stateRecord } from "./bill.js";
import { federal } from "./test-helpers.js";

void test("Billion's bill numbers come from the scrapers' own formatters", () => {
  assert.equal(federal("HR", "1234", "t").billNumber, "H.R. 1234");
  assert.equal(federal("S", "56", "t").billNumber, "S. 56");
  assert.equal(federal("HRES", "1694", "t").billNumber, "H.Res. 1694");
  const texas = stateRecord({
    state: "tx",
    session: "90R",
    identifier: "hb271",
    title: "t",
  });
  assert.equal(texas?.billNumber, "TX HB 271 (90R)");
  const california = stateRecord({
    state: "ca",
    session: "20272028",
    identifier: "AB 1",
    title: "t",
  });
  assert.equal(california?.billNumber, "CA AB 1 (2027-2028)");
  assert.equal(
    stateRecord({
      state: "ca",
      session: "2027",
      identifier: "nonsense",
      title: "t",
    }),
    undefined,
  );
});

void test("an identifier counts only when the headline writes it, however it spaces and dots it", () => {
  const cases: [
    Parameters<typeof parseIdentifierFor>[0],
    string,
    string,
    boolean,
  ][] = [
    ["us", "H.R. 1234", "Rep. X's H.R. 1234 would ban phones in class", true],
    ["us", "H.R. 1234", "HR 1234 clears the House", true],
    ["us", "H.Res. 1694", "House votes on H. Res. 1694", true],
    ["us", "S. 56", "Senators push S. 56 forward", true],
    // A number from the model's memory is not in the headline.
    ["us", "H.R. 1234", "House passes bill to ban phones in class", false],
    // The same digits inside a longer number are another bill.
    ["us", "H.R. 123", "H.R. 1234 clears the House", false],
    ["tx", "HB 271", "Texas HB 271 would ban red-light cameras", true],
    ["ca", "AB 1", "Newsom signs AB 1 and AB 12", true],
    ["ca", "AB 1", "Newsom signs AB 12", false],
    ["ca", "SB 594", "S.B. 594 heads to the governor", true],
  ];
  for (const [jurisdiction, identifier, headline, expected] of cases) {
    const parsed = parseIdentifierFor(jurisdiction, identifier);
    assert.ok(parsed, identifier);
    assert.equal(headlineWrites(parsed, headline), expected, headline);
  }
});

void test("text that is not a bill identifier for that jurisdiction is rejected", () => {
  assert.equal(parseIdentifierFor("us", ""), undefined);
  assert.equal(parseIdentifierFor("us", "SB 594"), undefined);
  assert.equal(parseIdentifierFor("tx", "the Kids Act"), undefined);
});
