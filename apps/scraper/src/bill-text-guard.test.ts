import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL(".", import.meta.url));
const THIS_FILE = "bill-text-guard.test.ts";

/** The one place a source document may be cut to its opening: court and government text. */
const EXCERPT_HELPER = join("utils", "ai", "source-excerpt.ts");

/**
 * A fixed-size cut of source text. H.R. 7008's brief said the bill set no
 * penalties because they sat past one of these.
 */
const TEXT_WINDOW =
  /SOURCE_WINDOW|\.(?:slice|substring|substr)\(\s*0\s*,\s*24_?000\s*\)/;

/** An import that reaches past `bill-text/index.ts` into the module's files. */
const INTERNAL_IMPORT =
  /(?:from|import\()\s*["'][^"']*\bbill-text\/(?!index(?:\.js)?["'])[^"']*["']/;

function sourceFiles(dir: string = SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith(".ts") ? [relative(SRC, path)] : [];
  });
}

function offenders(pattern: RegExp, exempt: (file: string) => boolean) {
  return sourceFiles()
    .filter((file) => file !== THIS_FILE && !exempt(file))
    .flatMap((file) =>
      readFileSync(join(SRC, file), "utf8")
        .split("\n")
        .flatMap((line, index) =>
          pattern.test(line) ? [`${file}:${index + 1}: ${line.trim()}`] : [],
        ),
    );
}

test("the patterns catch what they are meant to catch", () => {
  for (const line of [
    "const SOURCE_WINDOW = 24_000;",
    "${input.fullText.slice(0, 24000)}",
    "text.slice(0, 24_000)",
    "fullText.substring(0, SOURCE_WINDOW)",
  ]) {
    assert.match(line, TEXT_WINDOW);
  }
  assert.doesNotMatch("export const PIECE_MAX = 24_000;", TEXT_WINDOW);

  assert.match(
    'import { x } from "../bill-text/evidence.js";',
    INTERNAL_IMPORT,
  );
  assert.match('await import("./bill-text/understand");', INTERNAL_IMPORT);
  assert.doesNotMatch(
    'import { x } from "../../bill-text/index.js";',
    INTERNAL_IMPORT,
  );
});

test("no fixed window cuts source text outside the court and government excerpt helper", () => {
  assert.deepEqual(
    offenders(TEXT_WINDOW, (file) => file === EXCERPT_HELPER),
    [],
  );
});

test("code outside bill-text imports it through index.ts only", () => {
  const inside = `bill-text${sep}`;
  assert.deepEqual(
    offenders(
      INTERNAL_IMPORT,
      (file) =>
        file.startsWith(inside) ||
        // Tests may build sources with the parser and the test helpers.
        file.endsWith(".test.ts") ||
        // The entry point loads the environment, then the CLI.
        file === "bill-text-entry.ts",
    ),
    [],
  );
});
