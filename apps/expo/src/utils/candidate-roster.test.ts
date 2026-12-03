import assert from "node:assert/strict";
import test from "node:test";

import type { RosterPerson } from "./candidate-roster";
import {
  judgeRole,
  matchesSearch,
  readWholeRoster,
  rosterKinds,
} from "./candidate-roster";

const person = (
  officeFamily: RosterPerson["officeFamily"],
  office: string,
  name: string,
  jurisdictionLabel = "California",
): RosterPerson => ({
  identity: {
    candidateId: name,
    contestId: office,
    electionDate: "2026-11-03",
    jurisdiction: "ocd-division/country:us/state:ca",
  },
  name,
  office,
  jurisdictionLabel,
  officeFamily,
  ballotStatus: "on_ballot",
  status: "unavailable",
});

void test("every person lands in exactly one race, in reading order", () => {
  const roster = [
    person("us_house", "United States Representative District 10", "A"),
    person("us_house", "United States Representative District 2", "B"),
    person("statewide", "Controller", "C"),
    person("us_house", "United States Representative District 2", "D"),
    person("statewide", "Governor", "E"),
    person("local", "City of San José Council, District 5", "F"),
  ];
  const kinds = rosterKinds(roster);
  assert.deepEqual(
    kinds.map((kind) => [kind.kind, kind.groups.map((group) => group.office)]),
    [
      ["statewide", ["Governor", "Controller"]],
      [
        "us_house",
        [
          "United States Representative District 2",
          "United States Representative District 10",
        ],
      ],
      ["local", ["City of San José Council, District 5"]],
    ],
  );
  assert.deepEqual(
    kinds[1]?.groups.map((group) => [group.district, group.people.length]),
    [
      ["2", 2],
      ["10", 1],
    ],
  );
  // A city's district is part of its name, not a state district number.
  assert.equal(kinds[2]?.groups[0]?.district, undefined);
  assert.equal(
    kinds.flatMap((kind) => kind.groups.flatMap((group) => group.people))
      .length,
    roster.length,
  );
});

void test("judges share their court's heading, highest court first", () => {
  const judge = (office: string, name: string, court: string) =>
    person("judicial_retention", office, name, court);
  const kinds = rosterKinds([
    judge(
      "Associate Justice, Court of Appeal, Second District, Division Two",
      "A",
      "California · Second Appellate District, Division Two",
    ),
    judge("Associate Justice of the Supreme Court", "B", "California"),
    judge(
      "Associate Justice, Court of Appeal, First District, Division Five",
      "C",
      "California · First Appellate District, Division Five",
    ),
    judge(
      "Presiding Justice, Court of Appeal, Second District, Division Two",
      "D",
      "California · Second Appellate District, Division Two",
    ),
  ]);
  assert.deepEqual(
    kinds[0]?.groups.map((group) => [
      group.court,
      group.people.map((p) => p.name),
    ]),
    [
      ["", ["B"]],
      ["First Appellate District, Division Five", ["C"]],
      ["Second Appellate District, Division Two", ["A", "D"]],
    ],
  );
  assert.equal(
    judgeRole("Associate Justice of the Supreme Court"),
    "Associate Justice",
  );
  assert.equal(
    judgeRole("Presiding Justice, Court of Appeal, Second District"),
    "Presiding Justice",
  );
});

void test("search ignores accents and does not confuse district numbers", () => {
  assert.ok(matchesSearch("Andrés Quintero San José", "andres san jose"));
  assert.ok(matchesSearch("State Senate District 1", "district 1"));
  assert.ok(!matchesSearch("State Senate District 10", "district 1"));
  assert.ok(!matchesSearch("Adam Gray", "adam vena"));
  assert.ok(matchesSearch("Adam Gray", "  "));
});

void test("the whole roster is read page by page from one snapshot", async () => {
  type Page = Awaited<ReturnType<typeof readWholeRoster>>;
  const page = (name: string, nextCursor: string | null, snapshotId = "one") =>
    ({
      snapshotId,
      nextCursor,
      items: [person("statewide", "Governor", name)],
    }) as Page;
  const pages: Record<string, Page> = {
    "": page("A", "b"),
    b: page("B", "c"),
    c: page("C", null),
  };
  const all = await readWholeRoster((cursor) =>
    Promise.resolve(pages[cursor ?? ""] ?? page("?", null)),
  );
  assert.deepEqual(
    all.items.map((item) => item.name),
    ["A", "B", "C"],
  );
  assert.equal(all.nextCursor, null);
  await assert.rejects(
    readWholeRoster((cursor) =>
      Promise.resolve(cursor ? page("B", null, "two") : page("A", "b")),
    ),
    /changed/,
  );
  await assert.rejects(
    readWholeRoster(() => Promise.resolve(page("A", "b"))),
    /advance/,
  );
});
