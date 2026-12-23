import { APIError, getSessionFromCtx } from "better-auth/api";

/**
 * Adding a way in (a passkey, an email) needs a recent sign-in, as deleting
 * the account does, so a stolen old session can't plant a lasting way in.
 * Does nothing without a session: the endpoint decides whether it needs one.
 */
export async function refuseStaleSession(
  ctx: Parameters<typeof getSessionFromCtx>[0],
  message: string,
) {
  const session = await getSessionFromCtx(ctx);
  if (!session) return;
  const freshAge = ctx.context.sessionConfig.freshAge * 1000;
  const age = Date.now() - new Date(session.session.createdAt).getTime();
  if (freshAge !== 0 && age >= freshAge) {
    throw new APIError("FORBIDDEN", { code: "SESSION_EXPIRED", message });
  }
}
