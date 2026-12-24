/**
 * Grants or revokes debate moderation, and suspends or lifts a suspension.
 * Nobody can grant moderation from the app, so the moderator list is exactly
 * what an operator ran here.
 *
 *   pnpm -F @acme/api debate-moderator list
 *   pnpm -F @acme/api debate-moderator grant <userId> <grantedBy> [--write]
 *   pnpm -F @acme/api debate-moderator revoke <userId> [--write]
 *   pnpm -F @acme/api debate-moderator suspended
 *   pnpm -F @acme/api debate-moderator suspend <userId> <suspendedBy> [--write]
 *   pnpm -F @acme/api debate-moderator lift <userId> [--write]
 */
import { eq } from "@acme/db";
import { db } from "@acme/db/client";
import { DebateModerator, DebateSuspension, user } from "@acme/db/schema";
import { loadRepoEnv } from "@acme/env/load";

import { liftSuspension, suspend } from "../lib/debate/moderation";

loadRepoEnv();
const [command, userId, ...rest] = process.argv.slice(2);
const write = rest.includes("--write");
const by = rest.find((arg) => arg !== "--write");

const USAGE =
  "Usage: debate-moderator list | grant <userId> <grantedBy> [--write] | revoke <userId> [--write] | suspended | suspend <userId> <suspendedBy> [--write] | lift <userId> [--write]";
const NEEDS_BY = new Set(["grant", "suspend"]);
const ACTIONS = new Set(["grant", "revoke", "suspend", "lift"]);

async function main() {
  const target = new URL(process.env.POSTGRES_URL ?? "");
  console.log(
    `Database target: ${target.hostname}:${target.port || "5432"}${target.pathname}`,
  );
  if (command === "list") {
    console.table(
      await db
        .select({
          userId: DebateModerator.userId,
          name: user.name,
          grantedBy: DebateModerator.grantedBy,
          createdAt: DebateModerator.createdAt,
        })
        .from(DebateModerator)
        .leftJoin(user, eq(user.id, DebateModerator.userId)),
    );
    return;
  }
  if (command === "suspended") {
    console.table(
      await db
        .select({
          userId: DebateSuspension.userId,
          name: user.name,
          suspendedBy: DebateSuspension.suspendedBy,
          postId: DebateSuspension.postId,
          createdAt: DebateSuspension.createdAt,
        })
        .from(DebateSuspension)
        .leftJoin(user, eq(user.id, DebateSuspension.userId)),
    );
    return;
  }
  if (
    !userId ||
    !command ||
    !ACTIONS.has(command) ||
    (NEEDS_BY.has(command) && !by)
  )
    throw new Error(USAGE);
  const [account] = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(eq(user.id, userId));
  if (!account) throw new Error("That account does not exist");
  if (!write) {
    console.log(`Would ${command} ${account.name}. Add --write to apply.`);
    return;
  }
  switch (command) {
    case "grant":
      await db
        .insert(DebateModerator)
        .values({ userId, grantedBy: by ?? "" })
        .onConflictDoNothing();
      console.log("Moderation granted.");
      return;
    case "revoke":
      await db
        .delete(DebateModerator)
        .where(eq(DebateModerator.userId, userId));
      console.log("Moderation revoked.");
      return;
    case "suspend":
      await suspend({ userId, suspendedBy: by ?? "" });
      console.log(`${account.name} can no longer write in debates.`);
      return;
    case "lift":
      console.log(
        (await liftSuspension(userId))
          ? `${account.name} can write in debates again.`
          : `${account.name} was not suspended.`,
      );
      return;
  }
}

void main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
