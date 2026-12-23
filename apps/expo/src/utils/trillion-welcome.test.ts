import assert from "node:assert/strict";
import test from "node:test";

import { CATALOG } from "~/i18n/app-strings";
import { welcomeStage } from "./trillion-welcome";

void test("only a reader onboarded before this version is introduced", () => {
  assert.equal(welcomeStage(null, true), "intro");
  assert.equal(welcomeStage(null, false), "done");
});

void test("a half-finished welcome resumes, and a finished one stays finished", () => {
  assert.equal(welcomeStage("done", true), "done");
  assert.equal(welcomeStage("intro", true), "intro");
  assert.equal(welcomeStage("spotlight", true), "spotlight");
  assert.equal(welcomeStage("something else", true), "done");
});

void test("the example reply quotes words the claim really contains", () => {
  const claim = CATALOG["trillionWelcome.claim"];
  const quoted = CATALOG["trillionWelcome.quoted"];
  for (const language of ["en", "es", "zh"] as const)
    assert.ok(claim[language].includes(quoted[language]), language);
});
