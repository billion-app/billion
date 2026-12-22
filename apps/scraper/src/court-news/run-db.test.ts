import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";
import { MockLanguageModelV3 } from "ai/test";

import { like } from "@acme/db";
import { CourtFeedEntry, CourtNewsLead, CourtWatch } from "@acme/db/schema";

import type { CourtFeedItem } from "../scrapers/federal-courts-feed.js";
import type { NewsArticle } from "./news-feed.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = DAY_MS / 24;
const fixtureUrl = process.env.FEDERAL_COURTS_TEST_POSTGRES_URL;

async function fixtureDatabase() {
  assert.ok(
    ["127.0.0.1", "localhost", "[::1]"].includes(new URL(fixtureUrl!).hostname),
    "This fixture test only writes to a local database",
  );
  process.env.POSTGRES_URL = fixtureUrl;
  return (await import("@acme/db/client")).db;
}

after(async () => {
  if (!fixtureUrl) return;
  const db = await fixtureDatabase();
  await (db as typeof db & { $client: { end(): Promise<void> } }).$client.end();
});

function promptText(
  prompt: readonly {
    content:
      | string
      | readonly ({ type: "text"; text: string } | { type: string })[];
  }[],
): string {
  return prompt
    .flatMap((message) =>
      typeof message.content === "string"
        ? [message.content]
        : message.content.map((part) => ("text" in part ? part.text : "")),
    )
    .join("");
}

function answer(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value) }],
    finishReason: { unified: "stop" as const, raw: "stop" },
    usage: {
      inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 1, text: 1, reasoning: 0 },
    },
    warnings: [],
  };
}

void test(
  "a news lead is matched once to the case the feed shows, watches it within the day's allowance, and expires when its case never appears",
  { skip: !fixtureUrl },
  async () => {
    const db = await fixtureDatabase();
    const store = await import("../scrapers/federal-courts-store.js");
    const { collectLeads, matchLeads } = await import("./run.js");

    // Party names and docket numbers nothing else in the database shares.
    const run = randomUUID().slice(0, 8);
    const now = new Date();
    const articleBase = `https://news.google.com/rss/articles/fixture-${run}`;
    const guidBase = `https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?news-${run}`;
    const names = ["alpha", "beta", "gamma", "delta", "epsilon"] as const;
    type Name = (typeof names)[number];
    const state = (name: Name) => `${name}${run}`;
    const caseNumber = (name: Name) => `9:96-cv-${run}${names.indexOf(name)}`;
    const articleUrl = (name: string) => `${articleBase}-${name}`;

    const article = (
      name: string,
      headline: string,
      ageDays: number,
    ): NewsArticle => ({
      url: articleUrl(name),
      headline,
      outlet: "Fixture Wire",
      publishedAt: new Date(now.valueOf() - ageDays * DAY_MS),
    });
    // Newest first is the order leads are matched in.
    const articles = [
      article("alpha", `${state("alpha")} sues DOJ over records`, 0.1),
      article("beta", `${state("beta")} sues DOJ over records`, 0.2),
      article("gamma", `${state("gamma")} sues DOJ over records`, 0.3),
      article("delta", `${state("delta")} sues DOJ over records`, 0.4),
      // Its three weeks are already over.
      article("epsilon", `${state("epsilon")} sues DOJ over records`, 22),
      article("sports", `Quarterback ${run} sues league over eligibility`, 0.1),
      // A federal case, but only the company being sued is named.
      article("onesided", `Company${run} is sued over a product`, 0.1),
    ];
    const notice = (name: Name, caption: string): CourtFeedItem => ({
      guid: `${guidBase}&${name}`,
      entryType: "Complaint",
      courtCode: "dcd",
      caseNumber: caseNumber(name),
      caption,
      documentUrl: null,
      docketUrl: `${guidBase}&${name}`,
      defendant: null,
      publishedAt: new Date(now.valueOf() - DAY_MS / 2),
    });
    const federalCaption = (name: Name) =>
      `STATE OF ${state(name).toUpperCase()} v. U.S. DEPARTMENT OF JUSTICE`;

    let extractionCalls = 0;
    let confirmCalls = 0;
    const model = new MockLanguageModelV3({
      doGenerate: async ({ prompt }) => {
        const text = promptText(prompt);
        const after = (marker: string) =>
          JSON.parse(text.slice(text.indexOf(marker) + marker.length)) as {
            id: number;
            headline?: string;
            caseName?: string;
          }[];
        let output: unknown;
        if (text.includes("Headlines (JSON):")) {
          extractionCalls++;
          output = {
            headlines: after("Headlines (JSON):").map(({ id, headline }) => {
              const challenger = /^(\S+) sues DOJ/.exec(headline ?? "")?.[1];
              const sued = /^(\S+) is sued/.exec(headline ?? "")?.[1];
              if (sued)
                return {
                  id,
                  isUsFederalCivilOrAppeal: true,
                  parties: [
                    {
                      side: "defendant",
                      name: sued,
                      captionNames: [],
                      federal: false,
                    },
                  ],
                  topic: `${sued} is being sued over a product.`,
                };
              return challenger
                ? {
                    id,
                    isUsFederalCivilOrAppeal: true,
                    parties: [
                      {
                        side: "challenger",
                        name: challenger,
                        captionNames: [`State of ${challenger}`],
                        federal: false,
                      },
                      {
                        side: "defendant",
                        name: "DOJ",
                        captionNames: ["Department of Justice"],
                        federal: true,
                      },
                    ],
                    topic: `${challenger} is suing the Justice Department for records.`,
                  }
                : {
                    id,
                    isUsFederalCivilOrAppeal: false,
                    parties: [],
                    topic: "",
                  };
            }),
          };
        } else {
          // Leads already in this database are turned down. For its own,
          // the fixture model takes any case but the one against a company.
          const own = text.includes(run);
          if (own) confirmCalls++;
          const fits = own
            ? after("Cases (JSON):").find(
                ({ caseName }) => !/decoy/i.test(caseName ?? ""),
              )
            : undefined;
          output = { secondNameIs: "Fixture.", caseId: fits?.id ?? 0 };
        }
        return answer(output);
      },
    });
    const models = [{ model, modelVersion: "fixture:news" }];
    // One new watch a day. The allowance is counted across the database, so
    // today's starts from the news watches already there.
    const today = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const settingsToday = {
      maxNew: (await store.newsWatchesAddedSince(today)) + 1,
    };
    const settings = { maxNew: 1 };
    const fetchArticles = async () => articles;

    const leads = async () =>
      new Map(
        (
          await db
            .select()
            .from(CourtNewsLead)
            .where(like(CourtNewsLead.url, `${articleBase}%`))
        ).map((row) => [row.url.slice(articleBase.length + 1), row]),
      );
    const watches = async () =>
      new Map(
        (
          await db
            .select()
            .from(CourtWatch)
            .where(like(CourtWatch.caseNumber, `9:96-cv-${run}%`))
        ).map((row) => [row.caseNumber, row]),
      );
    const matchedHere = (result: Awaited<ReturnType<typeof matchLeads>>) =>
      result.matched
        .filter(({ lead }) => lead.url.startsWith(articleBase))
        .map(({ lead, newWatch }) => [
          lead.url.slice(articleBase.length + 1),
          newWatch,
        ]);

    try {
      await store.storeFeedItems([
        notice("alpha", federalCaption("alpha")),
        notice("beta", federalCaption("beta")),
        notice("gamma", federalCaption("gamma")),
        notice(
          "delta",
          `STATE OF ${state("delta").toUpperCase()} v. ACME DECOY LLC`,
        ),
      ]);
      // Somebody stopped following the beta case.
      await store.addWatch({
        courtCode: "dcd",
        caseNumber: caseNumber("beta"),
        caption: "x",
        reason: "Fixture",
        addedBy: "manual",
      });
      await store.closeWatch("dcd", caseNumber("beta"));

      // A dry run reads the news and stores nothing.
      const dry = await collectLeads({
        apply: false,
        now,
        models,
        fetchArticles,
      });
      assert.equal(dry.leads.length, 5);
      assert.equal((await leads()).size, 0);

      // Only the federal lawsuits are stored, each unmatched for 21 days.
      const collected = await collectLeads({
        apply: true,
        now,
        models,
        fetchArticles,
      });
      assert.equal(collected.stored, 5);
      let rows = await leads();
      assert.deepEqual([...rows.keys()].sort(), [...names].sort());
      assert.equal(rows.get("alpha")?.status, "unmatched");
      assert.equal(
        rows.get("alpha")?.expiresAt.valueOf(),
        articles[0]!.publishedAt.valueOf() + 21 * DAY_MS,
      );

      // The same search again reads nothing and stores nothing.
      const callsBefore = extractionCalls;
      const again = await collectLeads({
        apply: true,
        now,
        models,
        fetchArticles,
      });
      assert.deepEqual([again.fresh, again.stored], [2, 0]);
      assert.equal(extractionCalls, callsBefore + 1);
      assert.equal((await leads()).size, 5);

      // A dry match reports the match and writes nothing.
      const dryMatch = await matchLeads({
        apply: false,
        now,
        settings: settingsToday,
        models,
      });
      assert.deepEqual(matchedHere(dryMatch)[0], ["alpha", true]);
      assert.equal((await watches()).get(caseNumber("alpha")), undefined);
      assert.equal((await leads()).get("alpha")?.status, "unmatched");

      // Day one: the allowance is one new watch, and alpha takes it. The
      // other leads are not asked about until a slot is free, even beta,
      // whose case is already watched. Epsilon is past its date.
      const dayOne = await matchLeads({
        apply: true,
        now,
        settings: settingsToday,
        models,
      });
      assert.deepEqual(matchedHere(dayOne), [["alpha", true]]);
      rows = await leads();
      let watched = await watches();
      assert.equal(rows.get("alpha")?.status, "matched");
      assert.equal(rows.get("alpha")?.matchedCaseNumber, caseNumber("alpha"));
      assert.equal(rows.get("alpha")?.matchedCourtCode, "dcd");
      assert.equal(watched.get(caseNumber("alpha"))?.addedBy, "news");
      assert.equal(
        watched.get(caseNumber("alpha"))?.reason,
        `${state("alpha")} is suing the Justice Department for records.`,
      );
      assert.equal(rows.get("beta")?.status, "unmatched");
      assert.equal(rows.get("gamma")?.status, "unmatched");
      assert.equal(watched.get(caseNumber("gamma")), undefined);
      assert.equal(rows.get("epsilon")?.status, "expired");

      // The same hour again: nothing is asked and nothing changes.
      let confirmsBefore = confirmCalls;
      const rerun = await matchLeads({
        apply: true,
        now,
        settings: settingsToday,
        models,
      });
      assert.deepEqual(matchedHere(rerun), []);
      assert.equal(confirmCalls, confirmsBefore);
      assert.equal((await watches()).size, 2);

      // Day two: beta's case is already watched, so its lead is matched
      // without a slot and the closed watch stays closed. Gamma gets the new
      // day's slot.
      const dayTwo = new Date(now.valueOf() + DAY_MS);
      assert.deepEqual(
        matchedHere(
          await matchLeads({ apply: true, now: dayTwo, settings, models }),
        ),
        [
          ["beta", false],
          ["gamma", true],
        ],
      );
      rows = await leads();
      watched = await watches();
      assert.equal(rows.get("beta")?.status, "matched");
      assert.equal(watched.get(caseNumber("beta"))?.status, "closed");
      assert.equal(watched.get(caseNumber("beta"))?.addedBy, "manual");
      assert.equal(watched.get(caseNumber("gamma"))?.addedBy, "news");

      // Day three: delta's only candidate is turned down, remembered, and
      // not asked about again.
      const dayThree = new Date(now.valueOf() + 2 * DAY_MS);
      const declined = await matchLeads({
        apply: true,
        now: dayThree,
        settings,
        models,
      });
      assert.deepEqual(matchedHere(declined), []);
      assert.deepEqual((await leads()).get("delta")?.declinedCases, [
        `${state("delta")} v. <federal>`,
      ]);
      confirmsBefore = confirmCalls;
      await matchLeads({ apply: true, now: dayThree, settings, models });
      assert.equal(confirmCalls, confirmsBefore);
      assert.equal((await leads()).get("delta")?.status, "unmatched");

      // An expired lead stays expired when its case finally files.
      await store.storeFeedItems([
        notice("epsilon", federalCaption("epsilon")),
      ]);
      const late = new Date(now.valueOf() + 3 * DAY_MS);
      assert.deepEqual(
        matchedHere(
          await matchLeads({ apply: true, now: late, settings, models }),
        ),
        [],
      );
      assert.equal((await leads()).get("epsilon")?.status, "expired");
      assert.equal((await watches()).get(caseNumber("epsilon")), undefined);
    } finally {
      await db
        .delete(CourtNewsLead)
        .where(like(CourtNewsLead.url, `${articleBase}%`));
      await db
        .delete(CourtWatch)
        .where(like(CourtWatch.caseNumber, `9:96-cv-${run}%`));
      await db
        .delete(CourtFeedEntry)
        .where(like(CourtFeedEntry.guid, `${guidBase}%`));
    }
  },
);

void test(
  "a story that names one side is not matched to a look-alike case that shows up after the model turned the others down",
  { skip: !fixtureUrl },
  async () => {
    const db = await fixtureDatabase();
    const store = await import("../scrapers/federal-courts-store.js");
    const { insertLeads, matchLeadToCase, unmatchedLeads } =
      await import("./store.js");
    const { matchLeads } = await import("./run.js");

    const run = randomUUID().slice(0, 8);
    const start = new Date();
    const leadUrl = `https://news.google.com/rss/articles/lookalike-${run}`;
    const guidBase = `https://ecf.nysd.uscourts.gov/cgi-bin/DktRpt.pl?lookalike-${run}`;
    const docket = (n: number) => `1:95-cv-${run}${n}`;
    const notice = (n: number, defendant: string, at: Date): CourtFeedItem => ({
      guid: `${guidBase}&${n}`,
      entryType: "Complaint",
      courtCode: "nysd",
      caseNumber: docket(n),
      caption: `GARCIA${run.toUpperCase()} v. ${defendant}`,
      documentUrl: null,
      docketUrl: `${guidBase}&${n}`,
      defendant: null,
      publishedAt: at,
    });

    // Follows the prompt's rule: it picks a case only when no other case in
    // the list has the same name.
    let confirmCalls = 0;
    const model = new MockLanguageModelV3({
      doGenerate: async ({ prompt }) => {
        const text = promptText(prompt);
        if (!text.includes(run))
          return answer({ secondNameIs: "Fixture.", caseId: 0 });
        confirmCalls++;
        const marker = "Cases (JSON):";
        const cases = JSON.parse(
          text.slice(text.indexOf(marker) + marker.length),
        ) as { id: number; caseName: string }[];
        const unique = cases.filter(
          ({ caseName }) =>
            cases.filter((other) => other.caseName === caseName).length === 1,
        );
        return answer({
          secondNameIs: "Fixture.",
          caseId: unique.length === 1 ? unique[0]!.id : 0,
        });
      },
    });
    const models = [{ model, modelVersion: "fixture:news" }];
    const settings = { maxNew: 100 };
    const match = (at: Date) =>
      matchLeads({ apply: true, now: at, settings, models });
    const lead = async () =>
      (
        await db
          .select()
          .from(CourtNewsLead)
          .where(like(CourtNewsLead.url, leadUrl))
      )[0];
    const newsWatches = async () =>
      (
        await db
          .select()
          .from(CourtWatch)
          .where(like(CourtWatch.caseNumber, `1:95-cv-${run}%`))
      ).map((watch) => watch.caseNumber);

    try {
      await insertLeads([
        {
          story: {
            url: leadUrl,
            headline: `Garcia${run} sues ICE over detention`,
            outlet: "Fixture Wire",
            publishedAt: start,
            alsoReportedBy: [],
          },
          parties: [
            {
              side: "challenger",
              name: `Garcia${run}`,
              captionNames: [],
              federal: false,
            },
            {
              side: "defendant",
              name: "ICE",
              captionNames: ["Immigration and Customs Enforcement"],
              federal: true,
            },
          ],
          topic: `Garcia${run} is suing ICE over detention.`,
          modelVersion: "fixture:news",
        },
      ]);

      // Hour one: three cases with the story's name. The model cannot tell
      // them apart and takes none.
      const firstNotices = new Date(start.valueOf() - HOUR_MS);
      await store.storeFeedItems(
        [1, 2, 3].map((n) => notice(n, "NOEM", firstNotices)),
      );
      await match(start);
      assert.equal(confirmCalls, 1);
      assert.equal((await lead())?.status, "unmatched");

      // Hour two: a fourth case with the same name files. It is no easier to
      // tell apart than the first three were.
      const hourTwo = new Date(start.valueOf() + HOUR_MS);
      await store.storeFeedItems([notice(4, "NOEM", start)]);
      await match(hourTwo);
      assert.equal(confirmCalls, 1);
      assert.equal((await lead())?.status, "unmatched");
      assert.deepEqual(await newsWatches(), []);

      // Four days on, the first cases have left the feed window and another
      // case with the same name files alone.
      const dayFour = new Date(start.valueOf() + 4 * DAY_MS);
      await store.storeFeedItems([
        notice(5, "NOEM", new Date(dayFour.valueOf() - HOUR_MS)),
      ]);
      await match(dayFour);
      assert.equal(confirmCalls, 1);
      assert.equal((await lead())?.status, "unmatched");
      assert.deepEqual(await newsWatches(), []);

      // ICE's acting director is the government too, so a case against him
      // is another look-alike.
      const dayFive = new Date(start.valueOf() + 5 * DAY_MS);
      await store.storeFeedItems([
        notice(6, "LYONS", new Date(dayFive.valueOf() - HOUR_MS)),
      ]);
      await match(dayFive);
      assert.equal(confirmCalls, 1);
      assert.equal((await lead())?.status, "unmatched");

      // A case against the agency the story names, alone, is the one.
      const dayNine = new Date(start.valueOf() + 9 * DAY_MS);
      await store.storeFeedItems([
        notice(
          7,
          "IMMIGRATION AND CUSTOMS ENFORCEMENT",
          new Date(dayNine.valueOf() - HOUR_MS),
        ),
      ]);
      await matchLeads({
        apply: true,
        now: dayNine,
        settings,
        models,
        timeBudgetMs: 0,
      });
      assert.equal(confirmCalls, 1, "a run out of time asks nothing");
      const [waiting] = (await unmatchedLeads(dayNine)).filter(
        ({ url }) => url === leadUrl,
      );
      await match(dayNine);
      const matched = await lead();
      assert.equal(matched?.status, "matched");
      assert.equal(matched?.matchedCaseNumber, docket(7));
      assert.deepEqual(await newsWatches(), [docket(7)]);

      // A second run that read the lead before it was matched adds nothing.
      assert.equal(
        await matchLeadToCase(
          waiting!,
          { courtCode: "nysd", caseNumber: docket(6), caption: "x" },
          dayNine,
        ),
        false,
      );
      assert.equal((await lead())?.matchedCaseNumber, docket(7));
      assert.deepEqual(await newsWatches(), [docket(7)]);
    } finally {
      await db.delete(CourtNewsLead).where(like(CourtNewsLead.url, leadUrl));
      await db
        .delete(CourtWatch)
        .where(like(CourtWatch.caseNumber, `1:95-cv-${run}%`));
      await db
        .delete(CourtFeedEntry)
        .where(like(CourtFeedEntry.guid, `${guidBase}%`));
    }
  },
);

/**
 * A story about Garcia suing Homeland Security, a feed of `GARCIA v. ...`
 * cases, and a model that picks the case the test tells it to.
 */
async function garciaVsDhsFixture(label: string) {
  const db = await fixtureDatabase();
  const store = await import("../scrapers/federal-courts-store.js");
  const { insertLeads } = await import("./store.js");
  const { matchLeads } = await import("./run.js");

  const run = randomUUID().slice(0, 8);
  const start = new Date();
  const headline = `Garcia${run} sues Homeland Security over detention`;
  const leadUrl = `https://news.google.com/rss/articles/${label}-${run}`;
  const guidBase = `https://ecf.nysd.uscourts.gov/cgi-bin/DktRpt.pl?${label}-${run}`;
  const docketPrefix = `1:94-cv-${run}`;
  const docket = (n: number) => `${docketPrefix}${n}`;
  let notices = 0;
  const notice = (n: number, defendant: string, at: Date): CourtFeedItem => ({
    guid: `${guidBase}&${n}&${notices++}`,
    entryType: "Complaint",
    courtCode: "nysd",
    caseNumber: docket(n),
    caption: `GARCIA${run.toUpperCase()} v. ${defendant}`,
    documentUrl: null,
    docketUrl: `${guidBase}&${n}`,
    defendant: null,
    publishedAt: at,
  });

  const model = {
    /** The id of the case the model picks from those shown; 0 picks none. */
    pick: (_cases: { id: number; caseName: string }[]) => 0,
    calls: 0,
  };
  const mock = new MockLanguageModelV3({
    doGenerate: async ({ prompt }) => {
      const text = promptText(prompt);
      if (!text.includes(run))
        return answer({ secondNameIs: "Fixture.", caseId: 0 });
      model.calls++;
      const marker = "Cases (JSON):";
      const cases = JSON.parse(
        text.slice(text.indexOf(marker) + marker.length),
      ) as { id: number; caseName: string }[];
      return answer({ secondNameIs: "Fixture.", caseId: model.pick(cases) });
    },
  });
  const models = [{ model: mock, modelVersion: "fixture:news" }];

  await insertLeads([
    {
      story: {
        url: leadUrl,
        headline,
        outlet: "Fixture Wire",
        publishedAt: start,
        alsoReportedBy: [],
      },
      parties: [
        {
          side: "challenger",
          name: `Garcia${run}`,
          captionNames: [],
          federal: false,
        },
        {
          side: "defendant",
          name: "DHS",
          captionNames: ["Department of Homeland Security"],
          federal: true,
        },
      ],
      topic: `Garcia${run} is suing Homeland Security over detention.`,
      modelVersion: "fixture:news",
    },
  ]);

  // What the job prints, where the supervisor's log reads it.
  const printed: string[] = [];
  const write = process.stderr.write.bind(process.stderr);
  process.stderr.write = ((chunk: string | Uint8Array, ...rest: never[]) => {
    printed.push(String(chunk));
    return write(chunk, ...rest);
  }) as typeof process.stderr.write;

  return {
    run,
    start,
    headline,
    docket,
    notice,
    model,
    printed,
    file: (items: CourtFeedItem[]) => store.storeFeedItems(items),
    match: (at: Date) =>
      matchLeads({ apply: true, now: at, settings: { maxNew: 100 }, models }),
    setDeclined: (declinedCases: string[]) =>
      db
        .update(CourtNewsLead)
        .set({ declinedCases })
        .where(like(CourtNewsLead.url, leadUrl)),
    lead: async () =>
      (
        await db
          .select()
          .from(CourtNewsLead)
          .where(like(CourtNewsLead.url, leadUrl))
      )[0],
    newsWatches: async () =>
      (
        await db
          .select()
          .from(CourtWatch)
          .where(like(CourtWatch.caseNumber, `${docketPrefix}%`))
      ).map((watch) => watch.caseNumber),
    cleanup: async () => {
      process.stderr.write = write;
      await db.delete(CourtNewsLead).where(like(CourtNewsLead.url, leadUrl));
      await db
        .delete(CourtWatch)
        .where(like(CourtWatch.caseNumber, `${docketPrefix}%`));
      await db
        .delete(CourtFeedEntry)
        .where(like(CourtFeedEntry.guid, `${guidBase}%`));
    },
  };
}

void test(
  "once the model turns down a case against the government for a story that names one side, the same party's later suits against the government, however spelt, are not matched",
  { skip: !fixtureUrl },
  async () => {
    const fixture = await garciaVsDhsFixture("spelling");
    const { start, notice, model } = fixture;
    const at = (days: number) => new Date(start.valueOf() + days * DAY_MS);
    try {
      await fixture.file([notice(1, "ICE", at(-1 / 24))]);
      await fixture.match(start);
      assert.equal(model.calls, 1);
      assert.equal((await fixture.lead())?.status, "unmatched");

      // From here on the model takes the first case it is shown.
      model.pick = () => 1;
      await fixture.file([
        notice(
          2,
          "U.S. IMMIGRATION AND CUSTOMS ENFORCEMENT (ICE)",
          at(4 - 1 / 24),
        ),
      ]);
      await fixture.match(at(4));
      await fixture.file([
        notice(3, "IMMIGRATION CUSTOM ENFORCEMENT et al", at(8 - 1 / 24)),
        notice(4, "LYONS", at(8 - 1 / 24)),
      ]);
      await fixture.match(at(8));
      assert.equal(model.calls, 1);
      assert.equal((await fixture.lead())?.status, "unmatched");
      assert.deepEqual(await fixture.newsWatches(), []);
    } finally {
      await fixture.cleanup();
    }
  },
);

void test(
  "a model's pick of a case name it already turned down adds no watch and is logged",
  { skip: !fixtureUrl },
  async () => {
    const fixture = await garciaVsDhsFixture("repick");
    const { start, notice, model, docket } = fixture;
    try {
      await fixture.file([
        notice(1, "U.S. DEPARTMENT OF HOMELAND SECURITY", start),
      ]);
      await fixture.match(start);
      assert.equal(model.calls, 1);

      // A case with a new name files, and the turned-down case has a newer
      // filing, so it is first in the list. The model picks it.
      const hourTwo = new Date(start.valueOf() + HOUR_MS);
      await fixture.file([
        notice(2, "DHS", start),
        notice(1, "U.S. DEPARTMENT OF HOMELAND SECURITY", hourTwo),
      ]);
      model.pick = () => 1;
      await fixture.match(hourTwo);
      assert.equal(model.calls, 2);
      assert.equal((await fixture.lead())?.status, "unmatched");
      assert.deepEqual(await fixture.newsWatches(), []);
      assert.ok(
        fixture.printed.some(
          (line) => line.includes(fixture.headline) && line.includes(docket(1)),
        ),
        "a warning names the lead and the case",
      );
    } finally {
      await fixture.cleanup();
    }
  },
);

/** The model's pick of the case against ICE, whatever else it is shown. */
const picksIce = (cases: { id: number; caseName: string }[]) =>
  cases.find(({ caseName }) => / v\. ice$/i.test(caseName))?.id ?? 0;

void test(
  "a model's pick of a case it turned down as a one-side match adds no watch, even when a new two-sided case gets it asked again",
  { skip: !fixtureUrl },
  async () => {
    const fixture = await garciaVsDhsFixture("oneside-repick");
    const { start, notice, model, docket } = fixture;
    try {
      await fixture.file([notice(1, "ICE", start)]);
      await fixture.match(start);
      assert.equal(model.calls, 1);
      assert.deepEqual((await fixture.lead())?.declinedCases, [
        `garcia${fixture.run} v. <federal>`,
      ]);

      // A suit against the agency the story names is new, so the model is
      // asked again, and it picks the case it already turned down.
      const hourTwo = new Date(start.valueOf() + HOUR_MS);
      await fixture.file([notice(2, "DHS", hourTwo)]);
      model.pick = picksIce;
      await fixture.match(hourTwo);
      assert.equal(model.calls, 2);
      assert.equal((await fixture.lead())?.status, "unmatched");
      assert.deepEqual(await fixture.newsWatches(), []);
      assert.ok(
        fixture.printed.some(
          (line) => line.includes(fixture.headline) && line.includes(docket(1)),
        ),
        "a warning names the lead and the case",
      );
    } finally {
      await fixture.cleanup();
    }
  },
);

void test(
  "a case turned down under its full name, as declines were stored before one-side keys, is neither asked about again nor matched",
  { skip: !fixtureUrl },
  async () => {
    const fixture = await garciaVsDhsFixture("legacy-decline");
    const { start, notice, model } = fixture;
    try {
      await fixture.setDeclined([`garcia${fixture.run} v. ice`]);
      model.pick = picksIce;
      await fixture.file([notice(1, "ICE", start)]);
      await fixture.match(start);
      assert.equal(model.calls, 0);

      const hourTwo = new Date(start.valueOf() + HOUR_MS);
      await fixture.file([notice(2, "DHS", hourTwo)]);
      await fixture.match(hourTwo);
      assert.equal(model.calls, 1);
      assert.equal((await fixture.lead())?.status, "unmatched");
      assert.deepEqual(await fixture.newsWatches(), []);
    } finally {
      await fixture.cleanup();
    }
  },
);
