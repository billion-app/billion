import assert from "node:assert/strict";
import test from "node:test";

import {
  distanceAtNode,
  journeyNodes,
  journeyRoad,
  LAW_NODE,
  lawJourney,
} from "./law-journey";

const states = (status: string) =>
  lawJourney(status).stops.map((stop) => `${stop.id}:${stop.state}`);

void test("a bill still moving waits past its last cleared step", () => {
  const journey = lawJourney("Passed House");

  assert.deepEqual(states("Passed House"), [
    "committee:cleared",
    "house:cleared",
    "senate:next",
    "executive:ahead",
  ]);
  assert.equal(journey.goldNode, 2);
  assert.equal(journey.billNode, 2.5);
});

void test("a Senate bill travels through the Senate first", () => {
  assert.deepEqual(states("Passed Senate"), [
    "committee:cleared",
    "senate:cleared",
    "house:next",
    "executive:ahead",
  ]);
});

void test("only an enacted bill reaches the law", () => {
  assert.equal(lawJourney("Enacted").billNode, LAW_NODE);
  assert.equal(lawJourney("Enacted").outcome, "enacted");
  assert.ok(lawJourney("Agreed to by both chambers").billNode < LAW_NODE - 1);
});

void test("a veto stops at the executive and gains no gold beyond it", () => {
  const journey = lawJourney("Vetoed");

  assert.equal(journey.outcome, "vetoed");
  assert.equal(journey.cleared, 3);
  assert.equal(journey.stops.at(-1)?.state, "stopped");
  assert.ok(journey.billNode < journey.goldNode);
});

void test("a bill that ended offers no next step", () => {
  for (const status of ["Failed", "Withdrawn"]) {
    const journey = lawJourney(status);
    assert.equal(journey.outcome, "ended", status);
    assert.ok(
      journey.stops.every((stop) => stop.state !== "next"),
      status,
    );
  }
});

void test("the road passes through every node in order", () => {
  const nodes = journeyNodes(354);
  const road = journeyRoad(nodes);

  assert.equal(road.nodeDistances.length, nodes.length);
  assert.ok(
    road.nodeDistances.every(
      (distance, index) =>
        index === 0 || distance > (road.nodeDistances[index - 1] ?? 0),
    ),
  );
  assert.equal(distanceAtNode(road.nodeDistances, 0), 0);
  assert.equal(distanceAtNode(road.nodeDistances, LAW_NODE), road.length);
  assert.equal(road.xs.at(-1), nodes.at(-1)?.x);
});
