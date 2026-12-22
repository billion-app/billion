import type { CourtCaseData, Scraper } from "../utils/types.js";
import type { ScotusItem } from "./scotus-source.js";
import { SCOTUS_DOCKET_DECIDED_STATUS } from "../utils/court-identity.js";
import { storedPendingScotusDockets } from "../utils/db/helpers.js";
import { setExpectedTotal } from "../utils/db/metrics.js";
import { upsertContent } from "../utils/db/operations.js";
import {
  clearRetry,
  dueRetries,
  recordRetry,
} from "../utils/db/retry-queue.js";
import { createLogger } from "../utils/log.js";
import { createNewItemLimiter } from "../utils/new-item-limit.js";
import { collectScotusCases } from "./scotus-source.js";
import { scotusConfig } from "./scotus.config.js";

const logger = createLogger("SCOTUS");

/** Rulings keep their `2026/25-170` keys; pending cases have their own namespace. */
function retryKey(item: ScotusItem): string {
  return item.kind === "opinion"
    ? `${item.year}/${item.caseNumber}`
    : `pending/${item.caseNumber}`;
}

function parseRetryKey(itemKey: string): ScotusItem {
  const pending = /^pending\/(.+)$/.exec(itemKey);
  if (pending) return { kind: "pending", caseNumber: pending[1]! };
  const opinion = /^(\d{4})\/(.+)$/.exec(itemKey);
  if (!opinion) throw new Error(`Invalid SCOTUS retry key: ${itemKey}`);
  return { kind: "opinion", year: Number(opinion[1]), caseNumber: opinion[2]! };
}

export async function runScotus(
  maxItems: number,
  dependencies = {
    collect: collectScotusCases,
    write: upsertContent,
    due: dueRetries,
    record: recordRetry,
    clear: clearRetry,
    storedPending: storedPendingScotusDockets,
  },
): Promise<void> {
  const key = "scotus";
  const retries = (await dependencies.due(key, maxItems)).map(({ itemKey }) =>
    parseRetryKey(itemKey),
  );
  const limiter = createNewItemLimiter();
  await dependencies.collect(maxItems, new Date(), {
    retries,
    storedPending: await dependencies.storedPending(),
    onCase: async (data, item) => {
      await storeScotusCases([data], async () => {
        const itemKey = retryKey(item);
        const outcome = await dependencies.write(
          { type: "court_case", data },
          { newItemLimiter: limiter },
        );
        if (outcome.status === "deferred") {
          if (outcome.reason !== "run budget reached")
            throw new Error(outcome.reason);
          // An open grant comes back through the list or the stored rows; a
          // ruling or a decided docket comes back only through its retry.
          if (
            item.kind === "opinion" ||
            data.status === SCOTUS_DOCKET_DECIDED_STATUS
          )
            await dependencies.record(key, itemKey, outcome.reason);
        } else {
          await dependencies.clear(key, itemKey);
          // The row now holds the newest record for this docket, which
          // supersedes a queued older ruling or its pending grant.
          for (const retry of retries) {
            if (
              retry.caseNumber === data.caseNumber &&
              retryKey(retry) !== itemKey
            )
              await dependencies.clear(key, retryKey(retry));
          }
        }
        return outcome;
      });
    },
    onError: async (item, error) => {
      await dependencies.record(
        key,
        retryKey(item),
        error instanceof Error ? error.message : String(error),
      );
    },
    onSettled: async (item) => {
      await dependencies.clear(key, retryKey(item));
    },
  });
}

export async function storeScotusCases(
  cases: CourtCaseData[],
  write = upsertContent,
): Promise<void> {
  setExpectedTotal(cases.length);
  const newItemLimiter = createNewItemLimiter();
  // Newest first, serially: today's ruling gets the first generation slot.
  for (const data of cases) {
    const outcome = await write(
      { type: "court_case", data },
      { newItemLimiter },
    );
    if (outcome.status === "written") {
      logger.success(`Processed ${data.caseNumber}: ${data.title}`);
    } else {
      logger.warn(`${outcome.status} ${data.caseNumber}: ${outcome.reason}`);
      if (
        outcome.status === "deferred" &&
        outcome.reason !== "run budget reached"
      ) {
        throw new Error(
          `SCOTUS ${data.caseNumber} deferred: ${outcome.reason}`,
        );
      }
    }
  }
}

export const scotus: Scraper = {
  ...scotusConfig,
  scrape: async (options) => {
    const maxItems =
      options?.maxItems ?? Number(process.env.SCOTUS_MAX_ITEMS || 20);
    await runScotus(maxItems);
  },
};
