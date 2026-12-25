/**
 * Runs the tests that need a real Postgres, which plain `pnpm test` skips.
 * Each file gets its own fresh copy of a migrated database, because some
 * expect an empty one. The databases are dropped afterwards.
 *
 *   pnpm --filter @acme/api test:db                  every database test
 *   pnpm --filter @acme/api test:db debate-fuzz      files whose path matches
 *
 * DB_TESTS_SERVER is the server to make them on; the default is the local
 * one from docker-compose.
 */
import { spawn } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import { cpus } from "node:os";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const server = new URL(
  process.env.DB_TESTS_SERVER ??
    "postgresql://postgres:postgres@127.0.0.1:54322",
);
if (!["localhost", "127.0.0.1"].includes(server.hostname))
  throw new Error("Database tests only run against a local server");

const root = fileURLToPath(new URL("..", import.meta.url));
const database = (name: string) => {
  const url = new URL(server);
  url.pathname = `/${name}`;
  return url.toString();
};

/** Settings that switch a file's database tests on. */
const SWITCH = /\b[A-Z_]+_TEST_(?:DATABASE|POSTGRES)_URL\b/g;
/** These also need collected research files that aren't in the repository. */
const NEEDS_FILES = "CANDIDATE_RESEARCH_TEST_DATABASE_URL";

const only = process.argv.slice(2);
const files = globSync(["src/**/*.test.ts", "test/*.test.ts"], { cwd: root })
  .map((file) => ({
    file,
    switches: [
      ...new Set(readFileSync(`${root}/${file}`, "utf8").match(SWITCH)),
    ],
  }))
  .filter(
    ({ file, switches }) =>
      switches.length > 0 &&
      !switches.includes(NEEDS_FILES) &&
      (!only.length || only.some((part) => file.includes(part))),
  );
if (!files.length) throw new Error("No database test matches");

function run(command: string, args: string[], env: Record<string, string>) {
  return new Promise<{ ok: boolean; output: string }>((resolve) => {
    const child = spawn(command, args, {
      cwd: root,
      env: { ...process.env, ...env },
    });
    let output = "";
    child.stdout.on("data", (chunk) => (output += String(chunk)));
    child.stderr.on("data", (chunk) => (output += String(chunk)));
    child.on("close", (code) => resolve({ ok: code === 0, output }));
  });
}

const admin = new pg.Client({ connectionString: database("postgres") });
await admin.connect();
const prefix = `billion_${process.pid}`;
const template = `${prefix}_template_test`;
const failed: string[] = [];

try {
  await admin.query(`create database ${template}`);
  const migrated = await run("pnpm", ["--filter", "@acme/db", "migrate"], {
    POSTGRES_URL: database(template),
  });
  if (!migrated.ok) throw new Error(`Migrations failed\n${migrated.output}`);

  const waiting = files.map((f, i) => ({ ...f, name: `${prefix}_${i}_test` }));
  const worker = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const { file, switches, name } = next;
      await admin.query(`create database ${name} template ${template}`);
      const url = database(name);
      const started = Date.now();
      const { ok, output } = await run("tsx", ["--test", file], {
        POSTGRES_URL: url,
        ...Object.fromEntries(switches.map((s) => [s, url])),
      });
      await admin.query(`drop database ${name} with (force)`);
      const seconds = ((Date.now() - started) / 1000).toFixed(0);
      console.log(`${ok ? "pass" : "FAIL"} ${basename(file)} (${seconds}s)`);
      if (!ok) {
        failed.push(file);
        console.log(output);
      }
    }
  };
  // One query at a time on `admin`, so workers only share it for a moment.
  await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, worker));
} finally {
  await admin.query(`drop database if exists ${template} with (force)`);
  await admin.end();
}

if (failed.length) {
  console.error(`\n${failed.length} failed: ${failed.join(", ")}`);
  process.exitCode = 1;
}
