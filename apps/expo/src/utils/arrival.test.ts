import assert from "node:assert/strict";
import test from "node:test";

import type { Arrival, Place } from "./arrival";
import {
  clearArrival,
  gateStep,
  getArrival,
  noteArrivalPlace,
  placeOf,
  recordArrival,
} from "./arrival";

const fresh: Arrival = {
  kind: "debate",
  sender: null,
  shown: false,
  setupUnderneath: false,
};
const read: Arrival = { ...fresh, shown: true };

function step(
  arrival: Arrival | null,
  place: Place,
  state: { completed?: boolean; setupDeferred?: boolean } = {},
) {
  return gateStep({
    completed: false,
    setupDeferred: false,
    ...state,
    arrival,
    place,
  });
}

void test("a first launch with no link goes to setup", () => {
  assert.equal(step(null, "home"), "onboard");
  assert.equal(step(null, "unknown"), "onboard");
  assert.equal(step(null, "reading"), "onboard");
});

void test("a link is never replaced by setup", () => {
  assert.equal(step(fresh, "unknown"), "stay");
  assert.equal(step(fresh, "home"), "stay");
  assert.equal(step(read, "reading"), "stay");
});

void test("leaving the linked screen for home offers setup once", () => {
  assert.equal(step(read, "home"), "offer");
  assert.equal(step(read, "home", { setupDeferred: true }), "stay");
  assert.equal(step(null, "home", { setupDeferred: true }), "stay");
});

void test("a finished reader and the setup screens are left alone", () => {
  assert.equal(step(read, "home", { completed: true }), "stay");
  assert.equal(step(read, "setup"), "stay");
  assert.equal(step(null, "setup"), "stay");
});

void test("places come from the route's first segment", () => {
  assert.equal(placeOf([]), "unknown");
  assert.equal(placeOf(["(tabs)", "feed"]), "home");
  assert.equal(placeOf(["(onboarding)", "welcome"]), "setup");
  assert.equal(placeOf(["debate", "[id]"]), "reading");
  assert.equal(placeOf(["puzzle"]), "reading");
});

void test("a new link starts unread", () => {
  recordArrival({ kind: "puzzle", href: "/puzzle", sender: "Maya" });
  noteArrivalPlace("reading");
  assert.deepEqual(getArrival(), {
    kind: "puzzle",
    sender: "Maya",
    shown: true,
    setupUnderneath: false,
  });
  recordArrival({ kind: "debate", href: "/debate/x", sender: null });
  assert.equal(getArrival()?.shown, false);
  clearArrival();
  assert.equal(getArrival(), null);
});

void test("a link that interrupts setup remembers setup is underneath", () => {
  recordArrival({ kind: "debate", href: "/debate/x", sender: null });
  noteArrivalPlace("setup");
  noteArrivalPlace("reading");
  assert.equal(getArrival()?.setupUnderneath, true);
  recordArrival({ kind: "debate", href: "/debate/x", sender: null });
  noteArrivalPlace("reading");
  noteArrivalPlace("setup");
  assert.equal(getArrival()?.setupUnderneath, false);
  clearArrival();
});
