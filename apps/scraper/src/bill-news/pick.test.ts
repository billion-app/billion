import assert from "node:assert/strict";
import test from "node:test";

import { coverage, groupAndRank, isCeremonial } from "./pick.js";
import { federal, story, texas } from "./test-helpers.js";

void test("measures that only honour or name something are ceremonial", () => {
  for (const title of [
    "To designate the facility of the United States Postal Service located at 12 Main Street in Dayton, Ohio, as the Jane Doe Post Office Building.",
    "To designate the clinic of the Department of Veterans Affairs in Reno as the John Roe VA Clinic.",
    "A resolution commemorating the 50th anniversary of the Wright Prize.",
    "Recognizing the importance of dental health.",
    "Honoring the life of Senator Poe.",
    "Congratulating the Ohio State football team on a national championship.",
    "Supporting the designation of March 2027 as National Reading Month.",
    "A resolution designating the week of June 1 as Foster Care Awareness Week.",
    "Celebrating Texas Independence Day",
  ])
    assert.equal(isCeremonial(title), true, title);
});

void test("bills and resolutions that take a position are not ceremonial", () => {
  for (const title of [
    "Expressing the sense of the Senate that the United States should leave the treaty.",
    "A bill to prohibit phones in public school classrooms.",
    "Condemning the invasion and calling for sanctions.",
    "Relating to red light camera enforcement.",
    "To amend title 18 to recognize a new category of fraud.",
    "To require the Secretary of Energy to name a lead for the grid program.",
  ])
    assert.equal(isCeremonial(title), false, title);
});

void test("coverage counts each story and every outlet that ran it", () => {
  assert.equal(coverage({ stories: [] }), 0);
  assert.equal(
    coverage({
      stories: [
        story("a", 1, [
          { url: "u1", headline: "a", outlet: "X" },
          { url: "u2", headline: "a", outlet: "Y" },
        ]),
        story("b", 2),
      ],
    }),
    4,
  );
});

void test("stories are grouped by bill and the widest coverage ranks first", () => {
  const ban = federal("HR", "1", "To ban phones.");
  const tolls = texas("HB 7", "Relating to tolls.");
  const cameras = federal("S", "2", "To end cameras.");
  const ranked = groupAndRank([
    { bill: ban, story: story("one", 1) },
    { bill: tolls, story: story("two", 2) },
    { bill: tolls, story: story("three", 3) },
    // The same story twice counts once.
    { bill: tolls, story: story("three", 3) },
    {
      bill: cameras,
      story: story("four", 4, [{ url: "u", headline: "four", outlet: "Z" }]),
    },
  ]);
  assert.deepEqual(
    ranked.map((bill) => [
      bill.billNumber,
      bill.stories.length,
      coverage(bill),
    ]),
    [
      ["S. 2", 1, 2],
      ["TX HB 7 (90R)", 2, 2],
      ["H.R. 1", 1, 1],
    ],
  );
});
