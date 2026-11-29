import assert from "node:assert/strict";
import test from "node:test";

import type { AppLanguage } from "~/i18n/language";
import { translateApp } from "~/i18n/app-strings";
import { stageBucketKey } from "./bill-stage-bucket";
import { translateCardMetadata } from "./card-metadata";
import { lawJourney } from "./law-journey";

/** The names the reader's path, the ring and the status line show. */
function shown(status: string, jurisdiction: string, language: AppLanguage) {
  const lower = lawJourney(status, jurisdiction).stops.find(
    (stop) => stop.id === "house",
  );
  assert.ok(lower);
  return {
    stage: translateApp(language, `homeVisual.stage.${lower.words}`),
    ringTitle: translateApp(language, `ring.title.${lower.words}`),
    status: translateCardMetadata(status, language, jurisdiction),
  };
}

void test("a California bill names its lower house the Assembly", () => {
  assert.deepEqual(shown("Passed House", "ca", "en"), {
    stage: "Assembly",
    ringTitle: "Assembly vote",
    status: "Passed Assembly",
  });
  assert.deepEqual(shown("Passed House", "ca", "es"), {
    stage: "Asamblea",
    ringTitle: "Voto en la Asamblea",
    status: "Aprobada en la Asamblea",
  });
  assert.deepEqual(shown("Passed House", "ca", "zh"), {
    stage: "众议会",
    ringTitle: "众议会表决",
    status: "众议会已通过",
  });
  assert.equal(
    translateCardMetadata("Agreed to in House", "en", "ca"),
    "Agreed to in Assembly",
  );
  // A Senate bill still waits on the Assembly next.
  const next = lawJourney("Passed Senate", "ca").stops.find(
    (stop) => stop.state === "next",
  );
  assert.equal(next?.words, "assembly");
});

void test("federal bills and House states keep the House", () => {
  for (const jurisdiction of ["federal", "ma", "nc", "tx"]) {
    assert.deepEqual(shown("Passed House", jurisdiction, "en"), {
      stage: "House",
      ringTitle: "House vote",
      status: "Passed House",
    });
  }
  assert.deepEqual(shown("Passed House", "federal", "es"), {
    stage: "Cámara",
    ringTitle: "Voto en la Cámara",
    status: "Aprobada en la Cámara de Representantes",
  });
  assert.deepEqual(shown("Passed House", "federal", "zh"), {
    stage: "众议院",
    ringTitle: "众议院表决",
    status: "众议院已通过",
  });
});

void test("the stage chart names the lower houses its bills have", () => {
  const federal = { jurisdiction: "federal" };
  const california = { jurisdiction: "ca" };
  const label = (bills: { jurisdiction: string }[]) =>
    translateApp("en", stageBucketKey("oneChamber", bills));

  assert.equal(label([federal]), "Passed House or Senate");
  assert.equal(label([california]), "Passed Assembly or Senate");
  assert.equal(
    label([federal, california]),
    "Passed House, Assembly or Senate",
  );
  assert.equal(
    stageBucketKey("committee", [california]),
    "homeVisual.bucket.committee",
  );
});
