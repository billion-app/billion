import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL(".", import.meta.url));
const THIS_FILE = "floor-guard.test.ts";

const INTERNAL_IMPORT =
  /(?:from|import\()\s*["'][^"']*\bfloor\/(?!index(?:\.js)?["'])[^"']*["']/;

function sourceFiles(dir: string = SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith(".ts") ? [relative(SRC, path)] : [];
  });
}

void test("the pattern catches an import of a floor file and allows the index", () => {
  assert.match('import { x } from "../floor/ledger.js";', INTERNAL_IMPORT);
  assert.match('await import("./floor/watch");', INTERNAL_IMPORT);
  assert.doesNotMatch(
    'import { runFloorWatch } from "../floor/index.js";',
    INTERNAL_IMPORT,
  );
});

void test("code outside floor imports it through index.ts only", () => {
  const inside = `floor${sep}`;
  const offenders = sourceFiles()
    .filter((file) => file !== THIS_FILE && !file.startsWith(inside))
    .flatMap((file) =>
      readFileSync(join(SRC, file), "utf8")
        .split("\n")
        .flatMap((line, index) =>
          INTERNAL_IMPORT.test(line)
            ? [`${file}:${index + 1}: ${line.trim()}`]
            : [],
        ),
    );
  assert.deepEqual(offenders, []);
});

void test("the floor index exports three functions and nothing else at run time", async () => {
  const exported = Object.keys(await import("./floor/index.js")).sort();
  assert.deepEqual(exported, [
    "floorRecordFor",
    "runFloorWatch",
    "withFloorActions",
  ]);
});
