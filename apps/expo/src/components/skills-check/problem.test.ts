import assert from "node:assert/strict";
import test from "node:test";

import { translateApp } from "~/i18n/app-strings";
import { isShown, PROBLEM_COPY, problemOf } from "./problem";

const serverError = (message: string) => ({
  message,
  data: { code: "SERVICE_UNAVAILABLE", httpStatus: 503 },
});

void test("server codes become problems; anything else from the server is unknown", () => {
  assert.equal(
    problemOf(serverError("grading_unavailable"), false),
    "grading_unavailable",
  );
  assert.equal(problemOf(serverError("grading_limit"), false), "grading_limit");
  assert.equal(
    problemOf(serverError("attempt_finished"), false),
    "attempt_finished",
  );
  assert.equal(problemOf(serverError("UNAUTHORIZED"), false), "unknown");
});

void test("no server answer reads as unreachable online and offline otherwise", () => {
  assert.equal(
    problemOf(new Error("Network request failed"), false),
    "unreachable",
  );
  assert.equal(problemOf(new Error("Network request failed"), true), "offline");
  assert.equal(problemOf(serverError("grading_limit"), true), "offline");
});

void test("only problems the person can act on are shown, each with its own copy", () => {
  assert.equal(isShown("attempt_finished"), false);
  assert.equal(isShown("grading_limit"), true);
  const texts = Object.values(PROBLEM_COPY).map((key) =>
    translateApp("en", key),
  );
  assert.equal(new Set(texts).size, texts.length);
  assert.match(translateApp("en", PROBLEM_COPY.offline), /offline/);
});
