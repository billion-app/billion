import assert from "node:assert/strict";
import test from "node:test";

import { briefWithRecordStatus, legalStatusOf } from "./bill-brief";
import { deriveBillLifecycle } from "./bill-status";

const agreed = (billNumber: string, chamber: "House" | "Senate") =>
  deriveBillLifecycle({
    billNumber,
    actions: [
      {
        text: `Resolution agreed to in ${chamber} without amendment by Unanimous Consent.`,
      },
    ],
  });

void test("a simple resolution its chamber agreed to is adopted, not proposed", () => {
  assert.equal(legalStatusOf(agreed("S.Res. 1011", "Senate")), "adopted");
  assert.equal(legalStatusOf(agreed("H.Res. 12", "House")), "adopted");
});

void test("a bill that passed one chamber is still proposed", () => {
  const lifecycle = deriveBillLifecycle({
    billNumber: "H.R. 1",
    actions: [{ text: "Passed House by recorded vote." }],
  });
  assert.equal(legalStatusOf(lifecycle), "proposed");
});

void test("a stored proposal is relabelled once the record moves on", () => {
  const proposal = { legalStatus: "proposed" as const };
  assert.deepEqual(briefWithRecordStatus(proposal, "adopted"), {
    legalStatus: "adopted",
    writtenBeforeAdoption: true,
  });
  assert.deepEqual(briefWithRecordStatus(proposal, "enacted"), {
    legalStatus: "enacted",
    writtenBeforeLaw: true,
  });
  assert.equal(briefWithRecordStatus(proposal, "proposed"), proposal);
  const adopted = { legalStatus: "adopted" as const };
  assert.equal(briefWithRecordStatus(adopted, "adopted"), adopted);
});
