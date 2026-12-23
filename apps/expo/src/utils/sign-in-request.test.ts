import assert from "node:assert/strict";
import test from "node:test";

import { createSignInRequests, SIGN_IN_PATH } from "./sign-in-request";

const DEBATE = "/debate/measure/43/c-services";

function counter() {
  const calls = { count: 0 };
  return { calls, then: () => void calls.count++ };
}

void test("signing in, then leaving the sheet, runs the action once", () => {
  const requests = createSignInRequests();
  const { calls, then } = counter();
  requests.routeChanged(DEBATE);
  assert.equal(requests.ask("Sign in to add your argument.", then), true);
  requests.routeChanged(SIGN_IN_PATH);
  requests.markSignedIn();
  assert.equal(calls.count, 0, "waits for the sheet to go");
  requests.routeChanged(DEBATE);
  assert.equal(calls.count, 1);
  requests.routeChanged("/debate/skills-check/locked");
  requests.routeChanged(DEBATE);
  assert.equal(calls.count, 1, "never runs twice");
});

void test("the sheet re-reporting its own route keeps the request", () => {
  const requests = createSignInRequests();
  const { calls, then } = counter();
  requests.ask("Sign in to add your argument.", then);
  requests.routeChanged(SIGN_IN_PATH);
  requests.routeChanged(SIGN_IN_PATH);
  requests.markSignedIn();
  requests.routeChanged(DEBATE);
  assert.equal(calls.count, 1);
});

void test("closing the sheet without signing in drops the action", () => {
  const requests = createSignInRequests();
  const first = counter();
  requests.ask("Sign in to add your argument.", first.then);
  requests.routeChanged(SIGN_IN_PATH);
  requests.routeChanged(DEBATE);
  assert.equal(first.calls.count, 0);
  assert.equal(requests.current(), null);

  const second = counter();
  assert.equal(requests.ask("Sign in to challenge.", second.then), true);
  requests.routeChanged(SIGN_IN_PATH);
  requests.markSignedIn();
  requests.routeChanged(DEBATE);
  assert.equal(first.calls.count, 0);
  assert.equal(second.calls.count, 1);
});

void test("a second ask while the sheet is open is ignored", () => {
  const requests = createSignInRequests();
  const first = counter();
  const second = counter();
  requests.ask("Sign in to add your argument.", first.then);
  assert.equal(requests.ask("Sign in to challenge.", second.then), false);
  assert.equal(requests.current()?.reason, "Sign in to add your argument.");
  requests.routeChanged(SIGN_IN_PATH);
  requests.markSignedIn();
  requests.routeChanged(DEBATE);
  assert.equal(first.calls.count, 1);
  assert.equal(second.calls.count, 0);
});
