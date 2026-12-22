/**
 * Grants or revokes debate moderation. Nobody can grant it from the app, so
 * the moderator list is exactly what an operator ran here.
 *
 *   pnpm -F @acme/api debate-moderator list
 *   pnpm -F @acme/api debate-moderator grant <userId> <grantedBy> [--write]
 *   pnpm -F @acme/api debate-moderator revoke <userId> [--write]
 */
import { eq } from "@acme/db";
import { db } from "@acme/db/client";
import { DebateModerator, user } from "@acme/db/schema";
import { loadRepoEnv } from "@acme/env/load";

loadRepoEnv();
const [command, userId, ...rest] = process.argv.slice(2);
const write = rest.includes("--write");
const grantedBy = rest.find((arg) => arg !== "--write");

async function main() {
  const target = new URL(process.env.POSTGRES_URL ?? "");
  console.log(
    `Database target: ${target.hostname}:${target.port || "5432"}${target.pathname}`,
  );
  if (command === "list") {
    const rows = await db
      .select({
        userId: DebateModerator.userId,
        name: user.name,
        grantedBy: DebateModerator.grantedBy,
        createdAt: DebateModerator.createdAt,
      })
      .from(DebateModerator)
      .leftJoin(user, eq(user.id, DebateModerator.userId));
    console.table(rows);
    return;
  }
  if (
    !userId ||
    (command !== "grant" && command !== "revoke") ||
    (command === "grant" && !grantedBy)
  )
    throw new Error(
      "Usage: debate-moderator list | grant <userId> <grantedBy> [--write] | revoke <userId> [--write]",
    );
  const [account] = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(eq(user.id, userId));
  if (!account) throw new Error("Moderator must be an existing account");
  if (!write) {
    console.log(
      `Would ${command} moderation for ${account.name}. Add --write to apply.`,
    );
    return;
  }
  if (command === "grant")
    await db
      .insert(DebateModerator)
      .values({ userId, grantedBy: grantedBy ?? "" })
      .onConflictDoNothing();
  else
    await db.delete(DebateModerator).where(eq(DebateModerator.userId, userId));
  console.log(`Moderation ${command === "grant" ? "granted" : "revoked"}.`);
}

void main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
