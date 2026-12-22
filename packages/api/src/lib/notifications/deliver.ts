import {
  and,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  notExists,
  or,
  sql,
} from "@acme/db";
import { db } from "@acme/db/client";
import {
  Bill,
  DeviceFollow,
  GovernmentContent,
  LocalDecision,
  NotificationOutbox,
  PushDevice,
} from "@acme/db/schema";

import {
  executiveOrderAlertCopy,
  followAlertCopy,
  localDecisionAlertCopy,
  newBillAlertCopy,
  TEST_ALERT_COPY,
  testAlertCopy,
} from "./copy";
import {
  expoPushMessage,
  getExpoPushReceipts,
  isUnregisteredTicket,
  sendExpoPush,
} from "./expo-push";
import {
  localDecisionChange,
  localDecisionVisible,
  localIngestionSettled,
  readLocalDecisionState,
} from "./local-decisions";
import { nextDeliveryAt } from "./quiet-hours";

export interface FollowNotificationRun {
  enqueued: number;
  sent: number;
  failed: number;
  unregistered: number;
}

const FOLLOW_REPEAT_WINDOW_MS = 7 * 86_400_000;

export function repeatsLastFollowAlert(
  lastBody: string | null,
  lastQueuedAt: Date | null,
  body: string,
  now: Date,
): boolean {
  return (
    lastBody === body &&
    lastQueuedAt !== null &&
    now.getTime() - lastQueuedAt.getTime() < FOLLOW_REPEAT_WINDOW_MS
  );
}

export async function enqueueFollowMoves(
  now = new Date(),
): Promise<{ enqueued: number }> {
  return db.transaction(async (tx) => {
    const due = await tx
      .select({
        followId: DeviceFollow.id,
        deviceId: DeviceFollow.deviceId,
        contentId: DeviceFollow.contentId,
        lastNotifiedActionAt: DeviceFollow.lastNotifiedActionAt,
        lastActionAt: Bill.lastActionAt,
        billId: Bill.id,
        title: Bill.title,
        billNumber: Bill.billNumber,
        status: Bill.status,
        actions: Bill.actions,
        quietHours: PushDevice.quietHours,
        quietStartMin: PushDevice.quietStartMin,
        quietEndMin: PushDevice.quietEndMin,
        timezone: PushDevice.timezone,
      })
      .from(DeviceFollow)
      .innerJoin(PushDevice, eq(PushDevice.id, DeviceFollow.deviceId))
      .innerJoin(Bill, eq(Bill.id, DeviceFollow.contentId))
      .where(
        and(
          eq(PushDevice.following, true),
          isNull(PushDevice.disabledAt),
          eq(DeviceFollow.contentType, "bill"),
          isNotNull(Bill.lastActionAt),
          or(
            isNull(DeviceFollow.lastNotifiedActionAt),
            // Bill timestamps are stored as UTC without a time zone; compare
            // instants explicitly so the DB session zone cannot replay a move.
            sql`${Bill.lastActionAt} AT TIME ZONE 'UTC' > ${DeviceFollow.lastNotifiedActionAt}`,
          ),
        ),
      )
      .for("update", { of: DeviceFollow, skipLocked: true });

    let enqueued = 0;
    for (const row of due) {
      if (!row.lastActionAt) continue;
      const copy = followAlertCopy({
        id: row.billId,
        title: row.title,
        billNumber: row.billNumber,
        status: row.status,
        actions: row.actions,
      });
      const notBefore = nextDeliveryAt(now, {
        quietHours: row.quietHours,
        quietStartMin: row.quietStartMin,
        quietEndMin: row.quietEndMin,
        timezone: row.timezone,
      });
      const [last] = await tx
        .select({
          body: NotificationOutbox.body,
          createdAt: NotificationOutbox.createdAt,
        })
        .from(NotificationOutbox)
        .where(
          and(
            eq(NotificationOutbox.deviceId, row.deviceId),
            eq(NotificationOutbox.contentId, row.contentId),
            eq(NotificationOutbox.kind, "follow"),
          ),
        )
        .orderBy(desc(NotificationOutbox.createdAt))
        .limit(1);
      if (
        repeatsLastFollowAlert(
          last?.body ?? null,
          last?.createdAt ?? null,
          copy.body,
          now,
        )
      ) {
        await tx
          .update(DeviceFollow)
          .set({ lastNotifiedActionAt: row.lastActionAt })
          .where(eq(DeviceFollow.id, row.followId));
        continue;
      }
      await tx.insert(NotificationOutbox).values({
        deviceId: row.deviceId,
        kind: copy.kind,
        title: copy.title,
        body: copy.body,
        href: copy.href,
        contentId: row.contentId,
        notBefore,
      });
      await tx
        .update(DeviceFollow)
        .set({ lastNotifiedActionAt: row.lastActionAt })
        .where(eq(DeviceFollow.id, row.followId));
      enqueued += 1;
    }
    return { enqueued };
  });
}

export async function enqueueLocalDecisionMoves(now = new Date()) {
  return db.transaction(async (tx) => {
    const follows = await tx
      .select({
        followId: DeviceFollow.id,
        deviceId: DeviceFollow.deviceId,
        state: DeviceFollow.localDecisionState,
        followedAt: DeviceFollow.createdAt,
        id: LocalDecision.id,
        title: LocalDecision.title,
        quietHours: PushDevice.quietHours,
        quietStartMin: PushDevice.quietStartMin,
        quietEndMin: PushDevice.quietEndMin,
        timezone: PushDevice.timezone,
      })
      .from(DeviceFollow)
      .innerJoin(PushDevice, eq(PushDevice.id, DeviceFollow.deviceId))
      .innerJoin(LocalDecision, eq(LocalDecision.id, DeviceFollow.contentId))
      .where(
        and(
          eq(DeviceFollow.contentType, "local_decision"),
          localDecisionVisible(),
          localIngestionSettled(now),
          isNull(PushDevice.disabledAt),
          eq(PushDevice.following, true),
        ),
      )
      .for("update", { of: DeviceFollow, skipLocked: true });
    let enqueued = 0;
    for (const follow of follows) {
      const state = await readLocalDecisionState(tx, follow.id);
      const change = localDecisionChange(
        follow.state,
        state,
        now,
        follow.followedAt,
      );
      if (change) {
        await tx.insert(NotificationOutbox).values({
          deviceId: follow.deviceId,
          contentId: follow.id,
          ...localDecisionAlertCopy(follow, change),
          notBefore: nextDeliveryAt(now, follow),
        });
        enqueued++;
      }
      await tx
        .update(DeviceFollow)
        .set({ localDecisionState: state })
        .where(eq(DeviceFollow.id, follow.followId));
    }
    return { enqueued };
  });
}

/** Discover only orders published since this subscription, never the archive. */
export async function enqueueExecutiveOrders(now = new Date()) {
  return db.transaction(async (tx) => {
    const due = await tx
      .select({
        deviceId: PushDevice.id,
        orderId: GovernmentContent.id,
        title: GovernmentContent.title,
        quietHours: PushDevice.quietHours,
        quietStartMin: PushDevice.quietStartMin,
        quietEndMin: PushDevice.quietEndMin,
        timezone: PushDevice.timezone,
      })
      .from(PushDevice)
      .innerJoin(
        GovernmentContent,
        and(
          eq(GovernmentContent.type, "Executive Order"),
          sql`${GovernmentContent.createdAt} AT TIME ZONE 'UTC' >= ${PushDevice.executiveOrdersSubscribedAt}`,
          // Sources often provide only a publication date (UTC midnight).
          sql`${GovernmentContent.publishedDate} >= date_trunc('day', ${PushDevice.executiveOrdersSubscribedAt} AT TIME ZONE 'UTC')`,
          lte(GovernmentContent.publishedDate, now),
        ),
      )
      .where(
        and(
          isNull(PushDevice.disabledAt),
          isNotNull(PushDevice.executiveOrdersSubscribedAt),
          notExists(
            tx
              .select({ id: NotificationOutbox.id })
              .from(NotificationOutbox)
              .where(
                and(
                  eq(NotificationOutbox.deviceId, PushDevice.id),
                  eq(NotificationOutbox.contentId, GovernmentContent.id),
                  eq(NotificationOutbox.kind, "executive"),
                ),
              ),
          ),
        ),
      )
      .orderBy(GovernmentContent.createdAt, GovernmentContent.id, PushDevice.id)
      .limit(1000)
      .for("update", { of: PushDevice, skipLocked: true });
    if (!due.length) return { enqueued: 0 };
    const inserted = await tx
      .insert(NotificationOutbox)
      .values(
        due.map((row) => ({
          deviceId: row.deviceId,
          contentId: row.orderId,
          ...executiveOrderAlertCopy({ id: row.orderId, title: row.title }),
          notBefore: nextDeliveryAt(now, row),
        })),
      )
      .onConflictDoNothing()
      .returning({ id: NotificationOutbox.id });
    return { enqueued: inserted.length };
  });
}

export async function enqueueNewBills(now = new Date()) {
  return db.transaction(async (tx) => {
    const due = await tx
      .select({
        deviceId: PushDevice.id,
        billId: Bill.id,
        title: Bill.title,
        billNumber: Bill.billNumber,
        quietHours: PushDevice.quietHours,
        quietStartMin: PushDevice.quietStartMin,
        quietEndMin: PushDevice.quietEndMin,
        timezone: PushDevice.timezone,
      })
      .from(PushDevice)
      .innerJoin(
        Bill,
        and(
          eq(Bill.sourceWebsite, "congress.gov"),
          sql`${Bill.createdAt} AT TIME ZONE 'UTC' >= ${PushDevice.newBillsSubscribedAt}`,
          lte(Bill.createdAt, now),
          sql`${Bill.introducedDate} >= date_trunc('day', ${Bill.createdAt}) - interval '7 days'`,
          sql`${Bill.introducedDate} <= ${Bill.createdAt}`,
        ),
      )
      .where(
        and(
          isNull(PushDevice.disabledAt),
          isNotNull(PushDevice.newBillsSubscribedAt),
          isNotNull(Bill.description),
          notExists(
            tx
              .select({ id: NotificationOutbox.id })
              .from(NotificationOutbox)
              .where(
                and(
                  eq(NotificationOutbox.deviceId, PushDevice.id),
                  eq(NotificationOutbox.contentId, Bill.id),
                  eq(NotificationOutbox.kind, "new_bill"),
                ),
              ),
          ),
        ),
      )
      .orderBy(Bill.createdAt, Bill.id, PushDevice.id)
      .limit(1000)
      .for("update", { of: PushDevice, skipLocked: true });
    if (!due.length) return { enqueued: 0 };
    const inserted = await tx
      .insert(NotificationOutbox)
      .values(
        due.map((row) => ({
          deviceId: row.deviceId,
          contentId: row.billId,
          ...newBillAlertCopy({
            id: row.billId,
            title: row.title,
            billNumber: row.billNumber,
          }),
          notBefore: nextDeliveryAt(now, row),
        })),
      )
      .onConflictDoNothing()
      .returning({ id: NotificationOutbox.id });
    return { enqueued: inserted.length };
  });
}

export async function enqueueTestAlert(
  deviceId: string,
  bill?: {
    id: string;
    title: string;
    billNumber: string;
    status?: string | null;
    actions?:
      | { date: string; text: string; type?: string; actionCode?: string }[]
      | null;
  },
  now = new Date(),
  language: "en" | "es" | "zh" = "en",
): Promise<string> {
  const copy =
    language !== "en"
      ? testAlertCopy(language)
      : bill
        ? followAlertCopy(bill)
        : TEST_ALERT_COPY;
  const [row] = await db
    .insert(NotificationOutbox)
    .values({
      deviceId,
      kind: "test",
      title: copy.title,
      body: copy.body,
      href: copy.href,
      contentId: bill?.id,
      notBefore: now,
    })
    .returning({ id: NotificationOutbox.id });
  if (!row) throw new Error("Could not queue the test alert.");
  return row.id;
}

export async function drainOutbox(
  now = new Date(),
  outboxId?: string,
): Promise<Omit<FollowNotificationRun, "enqueued">> {
  const disableIds = new Set<string>();
  const result = await db.transaction(async (tx) => {
    const due = await tx
      .select({
        id: NotificationOutbox.id,
        deviceId: NotificationOutbox.deviceId,
        kind: NotificationOutbox.kind,
        title: NotificationOutbox.title,
        body: NotificationOutbox.body,
        href: NotificationOutbox.href,
        token: PushDevice.expoPushToken,
      })
      .from(NotificationOutbox)
      .innerJoin(PushDevice, eq(PushDevice.id, NotificationOutbox.deviceId))
      .where(
        and(
          isNull(NotificationOutbox.sentAt),
          isNull(PushDevice.disabledAt),
          lte(NotificationOutbox.notBefore, now),
          outboxId ? eq(NotificationOutbox.id, outboxId) : undefined,
          or(
            ne(NotificationOutbox.kind, "executive"),
            and(
              isNotNull(PushDevice.executiveOrdersSubscribedAt),
              sql`${NotificationOutbox.createdAt} >= ${PushDevice.executiveOrdersSubscribedAt}`,
            ),
          ),
          or(
            ne(NotificationOutbox.kind, "new_bill"),
            and(
              isNotNull(PushDevice.newBillsSubscribedAt),
              sql`${NotificationOutbox.createdAt} >= ${PushDevice.newBillsSubscribedAt}`,
            ),
          ),
          or(
            ne(NotificationOutbox.kind, "follow"),
            and(
              eq(PushDevice.following, true),
              exists(
                tx
                  .select({ id: DeviceFollow.id })
                  .from(DeviceFollow)
                  .where(
                    and(
                      eq(DeviceFollow.deviceId, NotificationOutbox.deviceId),
                      eq(DeviceFollow.contentId, NotificationOutbox.contentId),
                      or(
                        ne(DeviceFollow.contentType, "local_decision"),
                        exists(
                          tx
                            .select({ id: LocalDecision.id })
                            .from(LocalDecision)
                            .where(
                              and(
                                eq(LocalDecision.id, DeviceFollow.contentId),
                                localDecisionVisible(),
                                localIngestionSettled(now),
                              ),
                            ),
                        ),
                      ),
                    ),
                  ),
              ),
            ),
          ),
        ),
      )
      // One Expo request per transaction: commit accepted tickets before the
      // next batch, and let other workers skip rows this worker already owns.
      .limit(100)
      .for(
        "update",
        outboxId
          ? { of: NotificationOutbox }
          : { of: NotificationOutbox, skipLocked: true },
      );

    if (due.length === 0) return { sent: 0, failed: 0, unregistered: 0 };

    const messages = due.map((row) =>
      expoPushMessage({
        to: row.token,
        title: row.title,
        body: row.body,
        href: row.href,
        kind: row.kind,
        test: row.kind === "test",
      }),
    );

    const tickets = await sendExpoPush(messages);
    let sent = 0;
    let failed = 0;
    let unregistered = 0;

    for (let i = 0; i < due.length; i++) {
      const row = due[i];
      if (!row) continue;
      const ticket = tickets[i];
      if (!ticket || ticket.status === "error") {
        failed += 1;
        if (ticket && isUnregisteredTicket(ticket)) {
          unregistered += 1;
          disableIds.add(row.deviceId);
        }
        await tx
          .update(NotificationOutbox)
          .set({
            error: ticket?.message ?? "Expo push returned no ticket",
            // Defer rejected tickets so this run can progress to other rows.
            notBefore: new Date(now.getTime() + 15 * 60_000),
          })
          .where(eq(NotificationOutbox.id, row.id));
        continue;
      }
      sent += 1;
      await tx
        .update(NotificationOutbox)
        .set({
          sentAt: now,
          ticket: ticket.id ?? null,
          error: null,
        })
        .where(eq(NotificationOutbox.id, row.id));
    }

    return { sent, failed, unregistered };
  });
  // Sync locks the device before cancelling outbox rows. Release outbox locks
  // before touching devices so an opt-out cannot roll back accepted tickets.
  if (disableIds.size > 0) {
    await db
      .update(PushDevice)
      .set({ disabledAt: now })
      .where(inArray(PushDevice.id, [...disableIds]));
  }
  return result;
}

export async function runFollowNotifications(
  now = new Date(),
): Promise<FollowNotificationRun & { receipts: ReceiptCheckRun }> {
  const receipts = await checkPushReceipts(now);
  const { enqueued } = await enqueueFollowMoves(now);
  const local = await enqueueLocalDecisionMoves(now);
  const executive = await enqueueExecutiveOrders(now);
  const bills = await enqueueNewBills(now);
  const drained = { sent: 0, failed: 0, unregistered: 0 };
  // Bound each run while allowing a broadcast to span multiple Expo requests.
  for (let batch = 0; batch < 20; batch++) {
    const result = await drainOutbox(now);
    drained.sent += result.sent;
    drained.failed += result.failed;
    drained.unregistered += result.unregistered;
    if (result.sent + result.failed < 100) break;
  }
  return {
    enqueued: enqueued + local.enqueued + executive.enqueued + bills.enqueued,
    ...drained,
    receipts,
  };
}

/** Send only the newly queued test; leave quiet-hours backlog untouched. */
export async function drainTestAlert(outboxId: string, now = new Date()) {
  const result = await drainOutbox(now, outboxId);
  if (result.sent || result.failed) return result;
  // An hourly worker may have held this row while the test request waited.
  const [row] = await db
    .select()
    .from(NotificationOutbox)
    .where(eq(NotificationOutbox.id, outboxId));
  return row?.sentAt && !row.error
    ? { sent: 1, failed: 0, unregistered: 0 }
    : result;
}

export interface ReceiptCheckRun {
  checked: number;
  failed: number;
  unregistered: number;
}

/** Expo recommends checking after 15 minutes; receipts expire after 24 hours. */
export async function checkPushReceipts(
  now = new Date(),
): Promise<ReceiptCheckRun> {
  return db.transaction(async (tx) => {
    const pending = await tx
      .select()
      .from(NotificationOutbox)
      .where(
        and(
          isNotNull(NotificationOutbox.ticket),
          isNull(NotificationOutbox.receiptCheckedAt),
          lte(NotificationOutbox.sentAt, new Date(now.getTime() - 15 * 60_000)),
        ),
      )
      .orderBy(NotificationOutbox.sentAt)
      .limit(1000)
      .for("update", { skipLocked: true });
    if (!pending.length) return { checked: 0, failed: 0, unregistered: 0 };
    const ids = pending.flatMap((row) => (row.ticket ? [row.ticket] : []));
    const receipts = await getExpoPushReceipts(ids);
    const result = { checked: 0, failed: 0, unregistered: 0 };
    for (const row of pending) {
      const receipt = row.ticket ? receipts[row.ticket] : undefined;
      const expired =
        row.sentAt && now.getTime() - row.sentAt.getTime() >= 24 * 3600_000;
      if (!receipt && !expired) continue;
      const error =
        receipt?.status === "ok"
          ? null
          : receipt
            ? `${receipt.details?.error ?? "PushDeliveryFailed"}: ${receipt.message ?? "Push provider rejected the notification"}`
            : "Push receipt unavailable after 24 hours; delivery unknown";
      await tx
        .update(NotificationOutbox)
        .set({ receiptCheckedAt: now, error })
        .where(eq(NotificationOutbox.id, row.id));
      result.checked++;
      if (error) result.failed++;
      if (receipt && isUnregisteredTicket(receipt)) {
        await tx
          .update(PushDevice)
          .set({ disabledAt: now })
          .where(eq(PushDevice.id, row.deviceId));
        result.unregistered++;
      }
    }
    return result;
  });
}
