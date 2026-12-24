import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { FloorPassage } from "./types";
import { parseHouseFloor } from "./house";
import { parseSenateFloor } from "./senate";
import { floorLogUrl, isMissingDayRedirect } from "./sources";
import { parseMeasure } from "./types";

const fixture = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8");

const senate = parseSenateFloor(
  fixture("senate-floor-2026-12-19.xml"),
  "senate-url",
);
const house = parseHouseFloor(
  fixture("house-floor-2026-12-16.xml"),
  "house-url",
);

const of = (passages: FloorPassage[], billType: string, billNumber: number) =>
  passages.filter(
    ({ measure }) =>
      measure.billType === billType && measure.billNumber === billNumber,
  );

void test("the Senate log of December 19 reports S.Res. 1011 agreed to by unanimous consent", () => {
  const [passage, ...rest] = of(senate, "sres", 1011);
  assert.ok(passage);
  assert.deepEqual(rest, []);
  assert.deepEqual(passage.measure, {
    congress: 119,
    billType: "sres",
    billNumber: 1011,
  });
  assert.equal(passage.chamber, "Senate");
  assert.equal(passage.legislativeDay, "2026-12-19");
  assert.equal(passage.decision.result, "passed");
  assert.equal(passage.decision.method, "unanimous-consent");
  assert.equal(
    passage.actionText,
    "Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
  );
  assert.equal(passage.sourceUrl, "senate-url");
});

void test("the Senate log yields only bills and resolutions, each a Senate decision", () => {
  assert.ok(senate.length > 0);
  for (const passage of senate) {
    assert.equal(passage.chamber, "Senate");
    assert.equal(passage.decision.chamber, "Senate");
    assert.doesNotMatch(passage.actionText, /[<>\n]/);
    assert.match(
      passage.measure.billType,
      /^(s|sres|sjres|sconres|hr|hres|hjres|hconres)$/,
    );
  }
});

void test("the House log of December 16 reports H.R. 7273 passed 413 to 10 on roll 377", () => {
  const [passage, ...rest] = of(house, "hr", 7273);
  assert.ok(passage);
  assert.deepEqual(rest, [], "the motion to reconsider is not a decision");
  assert.equal(passage.chamber, "House");
  assert.equal(passage.legislativeDay, "2026-12-16");
  assert.equal(passage.actionDate, "2026-12-16");
  assert.deepEqual(passage.decision, {
    chamber: "House",
    result: "passed",
    method: "recorded-vote",
    tally: { yeas: 413, nays: 10, roll: 377 },
    suspension: true,
  });
});

void test("no House passage comes from a motion to reconsider", () => {
  assert.ok(house.length > 5);
  for (const passage of house) {
    assert.doesNotMatch(passage.actionText, /motion to reconsider/i);
  }
});

void test("a failed House vote is recorded as failed", () => {
  const xml = fixture("house-floor-2026-12-16.xml").replace(
    "On motion to suspend the rules and pass the bill, as amended Agreed to by the Yeas and Nays: (2/3 required): 413 - 10",
    "On motion to suspend the rules and pass the bill, as amended Failed by the Yeas and Nays: (2/3 required): 213 - 210",
  );
  const [passage] = of(parseHouseFloor(xml, "house-url"), "hr", 7273);
  assert.ok(passage);
  assert.equal(passage.decision.result, "failed");
  assert.deepEqual(passage.decision.tally, { yeas: 213, nays: 210, roll: 377 });
});

void test("a failed Senate vote is recorded as failed", () => {
  const xml = fixture("senate-floor-2026-12-19.xml").replace(
    /Submitted in the Senate, considered, and agreed to without amendment by\s+Unanimous Consent\.\s*<\/document_status_text>\s*<\/document>\s*<document>\s*<docnum> S\.Res\. 1012/,
    "Failed of passage in Senate by Yea-Nay Vote. 40 - 58. Record Vote Number: 301.</document_status_text></document><document><docnum> S.Res. 1012",
  );
  const [passage] = of(parseSenateFloor(xml, "senate-url"), "sres", 1011);
  assert.ok(passage);
  assert.equal(passage.decision.result, "failed");
});

void test("a document that is not a floor log is an error, not an empty day", () => {
  assert.throws(() => parseHouseFloor("<html>Blocked</html>", "u"));
  assert.throws(() => parseSenateFloor("<html>Blocked</html>", "u"));
});

void test("measures are read as the logs write them; nominations and amendments are not measures", () => {
  assert.deepEqual(parseMeasure(" S.Res. 1011", 119), {
    congress: 119,
    billType: "sres",
    billNumber: 1011,
  });
  assert.equal(parseMeasure("H. Res. 1704", 119)?.billType, "hres");
  assert.equal(parseMeasure("H.Con.Res. 9", 119)?.billType, "hconres");
  assert.equal(parseMeasure("PN1234", 119), null);
  assert.equal(parseMeasure("S.Amdt. 3990", 119), null);
});

void test("the Senate files past years in a year folder and the House never does", () => {
  assert.equal(
    floorLogUrl("Senate", "2026-12-19", 2026),
    "https://www.senate.gov/legislative/LIS/floor_activity/12_19_2026_Senate_Floor.xml",
  );
  assert.equal(
    floorLogUrl("Senate", "2025-12-18", 2026),
    "https://www.senate.gov/legislative/LIS/floor_activity/2025/12_18_2025_Senate_Floor.xml",
  );
  assert.equal(
    floorLogUrl("House", "2026-12-16", 2026),
    "https://clerk.house.gov/floor/20261216.xml",
  );
});

void test("a redirect to senate.gov's file_not_found page means the day has no log", () => {
  assert.equal(
    isMissingDayRedirect({
      redirected: true,
      url: "https://www.senate.gov/pagelayout/general/one_item_and_teasers/file_not_found.htm",
    }),
    true,
  );
  assert.equal(
    isMissingDayRedirect({
      redirected: true,
      url: "https://www.senate.gov/legislative/LIS/floor_activity/moved.xml",
    }),
    false,
  );
});
