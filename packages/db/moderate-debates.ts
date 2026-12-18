/**
 * Reviewing reported debate claims by hand.
 *
 *   pnpm --filter @acme/db moderate list [--hidden]
 *   pnpm --filter @acme/db moderate hide <claimId>
 *   pnpm --filter @acme/db moderate restore <claimId>
 *   pnpm --filter @acme/db moderate hide-writer <claimId>
 *
 * Five different reporters hide a claim on their own. This is the other half:
 * an operator reads what was reported, then keeps it hidden or puts it back.
 * Hiding changes only what readers see. It never rewrites the claim, so every
 * action here can be undone with `restore`. The database it acts on is printed
 * first, without credentials.
 */
import { loadRepoEnv } from "@acme/env/load";

loadRepoEnv();

const { and, count, desc, eq, isNotNull, isNull, sql } =
  await import("drizzle-orm");
const { db } = await import("./src/client");
const { DebateClaim, DebateProfile, DebateReport } =
  await import("./src/schema");

const [command, claimId, ...flags] = process.argv.slice(2);

function target() {
  try {
    const url = new URL(process.env.POSTGRES_URL ?? "");
    return `${url.hostname}:${url.port || "5432"}${url.pathname}`;
  } catch {
    return "(POSTGRES_URL is missing or not a URL)";
  }
}

const short = (text: string) =>
  text.length > 120 ? `${text.slice(0, 117)}...` : text;

async function list(hidden: boolean) {
  const rows = await db
    .select({
      id: DebateClaim.id,
      body: DebateClaim.body,
      writer: DebateProfile.displayName,
      hiddenAt: DebateClaim.hiddenAt,
      reports: count(DebateReport.reporterId),
      reasons: sql<string>`string_agg(distinct ${DebateReport.reason}, ', ')`,
      latest: sql<Date>`max(${DebateReport.createdAt})`,
    })
    .from(DebateClaim)
    .innerJoin(DebateReport, eq(DebateReport.claimId, DebateClaim.id))
    .leftJoin(DebateProfile, eq(DebateProfile.userId, DebateClaim.authorId))
    .where(
      and(
        isNull(DebateClaim.deletedAt),
        hidden
          ? isNotNull(DebateClaim.hiddenAt)
          : // Reports a moderator already read, here or in the app, are done.
            sql`${DebateReport.createdAt} > coalesce(${DebateClaim.reviewedAt}, 'epoch'::timestamptz)`,
      ),
    )
    .groupBy(DebateClaim.id, DebateProfile.displayName)
    .orderBy(desc(sql`max(${DebateReport.createdAt})`));
  if (rows.length === 0) {
    console.log(hidden ? "No hidden reported claims." : "No open reports.");
    return;
  }
  for (const row of rows) {
    console.log(
      `${row.id}  ${row.writer ?? "(no name)"}  ${row.reports} report(s): ${row.reasons}`,
    );
    console.log(`  ${short(row.body)}`);
  }
}

async function setHidden(id: string, hidden: boolean) {
  const [claim] = await db
    .update(DebateClaim)
    .set({ hiddenAt: hidden ? new Date() : null, reviewedAt: new Date() })
    .where(and(eq(DebateClaim.id, id), isNull(DebateClaim.deletedAt)))
    .returning({ id: DebateClaim.id, body: DebateClaim.body });
  if (!claim) throw new Error(`No live claim ${id}.`);
  console.log(`${hidden ? "Hidden" : "Restored"}: ${short(claim.body)}`);
}

async function hideWriter(id: string) {
  const [claim] = await db
    .select({ authorId: DebateClaim.authorId })
    .from(DebateClaim)
    .where(eq(DebateClaim.id, id));
  if (!claim?.authorId) throw new Error(`No claim ${id} with a writer.`);
  const hidden = await db
    .update(DebateClaim)
    .set({ hiddenAt: new Date(), reviewedAt: new Date() })
    .where(
      and(
        eq(DebateClaim.authorId, claim.authorId),
        isNull(DebateClaim.hiddenAt),
        isNull(DebateClaim.deletedAt),
      ),
    )
    .returning({ id: DebateClaim.id });
  console.log(`Hidden ${hidden.length} claim(s) by the same writer.`);
  if (hidden.length)
    console.log(
      `Undo one at a time with restore, e.g. restore ${hidden[0]?.id}`,
    );
}

console.log(`Database: ${target()}`);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
try {
  if (command === "list") {
    // `list --hidden` puts the flag where the claim id would be.
    await list([claimId, ...flags].includes("--hidden"));
  } else if (
    (command === "hide" ||
      command === "restore" ||
      command === "hide-writer") &&
    claimId &&
    uuid.test(claimId)
  ) {
    if (command === "hide-writer") await hideWriter(claimId);
    else await setHidden(claimId, command === "hide");
  } else {
    console.error(
      "Usage: moderate list [--hidden] | hide <claimId> | restore <claimId> | hide-writer <claimId>",
    );
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  process.exit();
}
