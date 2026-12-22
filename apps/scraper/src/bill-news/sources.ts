import type { BillRecord, StateCode } from "./bill.js";
import { congressFetch } from "../scrapers/congress-api.js";
import { parseBillIdentifier } from "../scrapers/congress.js";
import { normalizeIdentifier } from "../scrapers/open-states-normalize.js";
import { jurisdictionFor, openStatesFetch } from "../scrapers/open-states.js";
import { createLogger } from "../utils/log.js";
import { federalRecord, stateRecord } from "./bill.js";

const logger = createLogger("bill-news-scout");

/** What the resolver needs from congress.gov and Open States. */
export interface BillSources {
  federalBill(
    congress: number,
    billType: string,
    number: string,
  ): Promise<BillRecord | null>;
  /** Bills of any type congress.gov changed in the last two weeks. */
  federalRecent(congress: number, now: Date): Promise<BillRecord[]>;
  federalHasText(record: BillRecord & { kind: "federal" }): Promise<boolean>;
  latestSession(state: StateCode): Promise<string>;
  stateBill(
    state: StateCode,
    session: string,
    identifier: string,
  ): Promise<BillRecord | null>;
  stateSearch(
    state: StateCode,
    session: string,
    query: string,
  ): Promise<BillRecord[]>;
}

const RECENT_DAYS = 14;
const RECENT_TYPES = ["hr", "s", "hres", "sres", "hjres", "sjres"] as const;
const RECENT_PAGE = 250;
/** The House files more than 250 bills in two weeks; this reaches 2,000 of them. */
const RECENT_MAX_PAGES = 8;
/** The free Open States tier allows about ten requests a minute. */
const STATE_PACE_MS = 6_000;
/**
 * The key is shared with the production jobs, and the free tier allows a few
 * hundred requests a day, so one run spends at most this many.
 */
export const STATE_CALL_BUDGET = 60;

interface ApiListItem {
  number: string;
  type: string;
  title: string;
}

export interface ApiSession {
  identifier: string;
  classification?: string;
  start_date?: string;
}

export interface StateBillResult {
  identifier: string;
  title: string;
  session: string;
}

/**
 * The newest regular session by start date, which may not have begun: bills
 * are prefiled weeks ahead. Special sessions ("2025E1") start later than the
 * regular one and hold a handful of bills, so they only count when no regular
 * session is listed.
 */
export function latestRegularSession(
  sessions: readonly ApiSession[],
): ApiSession | undefined {
  const dated = sessions.filter((entry) => entry.start_date);
  const regular = dated.filter((entry) => entry.classification !== "special");
  return [...(regular.length ? regular : dated)].sort((a, b) =>
    b.start_date!.localeCompare(a.start_date!),
  )[0];
}

/**
 * Open States ignores the session filter when `q` looks like an identifier and
 * returns the same number from older sessions, which are different bills.
 */
export function stateRecordsIn(
  state: StateCode,
  session: string,
  results: readonly StateBillResult[],
): BillRecord[] {
  return results.flatMap((bill) => {
    const record =
      bill.session === session
        ? stateRecord({
            state,
            session: bill.session,
            identifier: bill.identifier,
            title: bill.title,
          })
        : undefined;
    return record ? [record] : [];
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Spaces calls, caps how many a run makes, and stops for good after the first
 * one that fails: `fetchWithRetry` has already retried, so a failure here means
 * the daily quota is spent or the service is down, and every later call would
 * only wait out another backoff.
 */
export function createGate(options: {
  budget: number;
  paceMs: number;
  wait?: (ms: number) => Promise<unknown>;
}): <T>(call: () => Promise<T>) => Promise<T> {
  const wait = options.wait ?? sleep;
  let calls = 0;
  let last = 0;
  let failure: Error | undefined;
  return async (call) => {
    if (failure) throw failure;
    if (calls++ >= options.budget)
      throw new Error("Open States call budget for this run is spent");
    const delay = last + options.paceMs - Date.now();
    if (delay > 0) await wait(delay);
    try {
      return await call();
    } catch (error) {
      failure = new Error(
        `Open States is unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw failure;
    } finally {
      last = Date.now();
    }
  };
}

export function createBillSources(
  stateCallBudget = STATE_CALL_BUDGET,
): BillSources {
  const paced = createGate({ budget: stateCallBudget, paceMs: STATE_PACE_MS });
  const recent = new Map<number, Promise<BillRecord[]>>();
  const sessions = new Map<StateCode, Promise<string>>();

  const searches = new Map<string, Promise<BillRecord[]>>();
  const stateBills = (
    state: StateCode,
    session: string,
    query: string,
  ): Promise<BillRecord[]> => {
    const id = `${state}|${session}|${query.toLowerCase()}`;
    const known = searches.get(id);
    if (known) return known;
    const loading = searchStateBills(state, session, query);
    searches.set(id, loading);
    return loading;
  };
  const searchStateBills = async (
    state: StateCode,
    session: string,
    query: string,
  ): Promise<BillRecord[]> => {
    const response = await paced(() =>
      openStatesFetch<{ results: StateBillResult[] }>("/bills", {
        jurisdiction: jurisdictionFor(state),
        session,
        q: query,
        per_page: 20,
      }),
    );
    return stateRecordsIn(state, session, response.results);
  };

  return {
    async federalBill(congress, billType, number) {
      try {
        const { bill } = await congressFetch<{ bill: ApiListItem }>(
          `/bill/${congress}/${billType}/${number}`,
        );
        return federalRecord({
          congress,
          billType: bill.type,
          number: bill.number,
          title: bill.title,
        });
      } catch (error) {
        logger.warn(
          `${billType}${number} not found in congress ${congress}: ${error instanceof Error ? error.message : String(error)}`,
        );
        return null;
      }
    },

    federalRecent(congress, now) {
      const cached = recent.get(congress);
      if (cached) return cached;
      const from = new Date(now.valueOf() - RECENT_DAYS * 24 * 60 * 60 * 1000)
        .toISOString()
        .replace(/\.\d{3}Z$/, "Z");
      const loading = (async () => {
        const records: BillRecord[] = [];
        for (const billType of RECENT_TYPES) {
          for (let page = 0; page < RECENT_MAX_PAGES; page++) {
            const { bills } = await congressFetch<{ bills: ApiListItem[] }>(
              `/bill/${congress}/${billType}`,
              {
                fromDateTime: from,
                sort: "updateDate desc",
                limit: RECENT_PAGE,
                offset: page * RECENT_PAGE,
              },
            );
            records.push(
              ...bills.map((bill) =>
                federalRecord({
                  congress,
                  billType: bill.type,
                  number: bill.number,
                  title: bill.title,
                }),
              ),
            );
            if (bills.length < RECENT_PAGE) break;
          }
        }
        return records;
      })();
      recent.set(congress, loading);
      return loading;
    },

    async federalHasText(record) {
      const parsed = parseBillIdentifier(record.billNumber);
      if (!parsed) return false;
      const { textVersions } = await congressFetch<{
        textVersions?: unknown[];
      }>(
        `/bill/${record.congress}/${parsed.billType}/${parsed.billNumber}/text`,
      );
      return (textVersions?.length ?? 0) > 0;
    },

    latestSession(state) {
      let session = sessions.get(state);
      if (!session) {
        session = paced(() =>
          openStatesFetch<{ legislative_sessions: ApiSession[] }>(
            `/jurisdictions/${encodeURIComponent(jurisdictionFor(state))}`,
            { include: "legislative_sessions" },
          ),
        ).then(({ legislative_sessions }) => {
          const latest = latestRegularSession(legislative_sessions);
          if (!latest) throw new Error(`No sessions listed for ${state}`);
          return latest.identifier;
        });
        sessions.set(state, session);
      }
      return session;
    },

    async stateBill(state, session, identifier) {
      const results = await stateBills(state, session, identifier);
      return (
        results.find(
          (record) =>
            record.kind === "state" &&
            normalizeIdentifier(record.identifier) === identifier,
        ) ?? null
      );
    },

    stateSearch: stateBills,
  };
}
