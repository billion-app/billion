import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

void test("the discovery rule stays one condition beside a place filter", () => {
  const source = readFileSync(
    new URL("./bill-discovery.ts", import.meta.url),
    "utf8",
  );
  const text = /billDiscoveryCondition = sql`([\s\S]*?)`;/u.exec(source)?.[1];
  assert.ok(text);
  assert.ok(text.startsWith("(not ("));
  // The outer bracket closes only at the very end.
  const plain = text.replace(/\$\{[^}]*\}/gu, "").replace(/'[^']*'/gu, "''");
  let depth = 0;
  let closedAt = -1;
  [...plain].forEach((char, index) => {
    if (char === "(") depth++;
    if (char === ")" && --depth === 0 && closedAt < 0) closedAt = index;
  });
  assert.equal(closedAt, [...plain].length - 1);
});
