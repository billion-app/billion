import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { courtSourceDocuments } from "@acme/validators";

import type { CourtFeedItem } from "./federal-courts-feed.js";
import { scrapers } from "../scrapers.js";
import { buildWatchedCase, readableCaption } from "./federal-courts-case.js";
import {
  classifyEntryType,
  ENTRY_CLASSES,
} from "./federal-courts-entry-types.js";
import { parseCourtFeed } from "./federal-courts-feed.js";
import {
  COURT_FEEDS,
  FEDERAL_COURTS,
  federalCourt,
  normalizeCaseNumber,
} from "./federal-courts-registry.js";
import { ingestCourtFeeds } from "./federal-courts.js";

const dcd = federalCourt("dcd")!;
const nysd = federalCourt("nysd")!;
const cadc = federalCourt("cadc")!;

const majorStep = (plain: string) => ({ significance: "major", plain });
const minorStep = (plain: string) => ({ significance: "minor", plain });

// Trimmed copies of the feeds as the courts served them on Dec 21, 2026.
const fixture = (code: string) =>
  readFile(
    new URL(`./__fixtures__/federal-courts/${code}.xml`, import.meta.url),
    "latin1",
  );

void test("a district feed item becomes a filing notice with its docket and document links", async () => {
  const { items, unreadable } = parseCourtFeed(await fixture("dcd"), dcd);
  assert.equal(unreadable, 0);
  assert.equal(items.length, 6);
  assert.deepEqual(items[0], {
    guid: "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?293522&85",
    entryType: "Extension of Time to",
    courtCode: "dcd",
    caseNumber: "1:26-cv-02101",
    caption: "WISHNICK et al v. U.S. DEPARTMENT OF COMMERCE et al",
    documentUrl:
      "https://ecf.dcd.uscourts.gov/doc1/045112558714?caseid=293522&de_seq_num=85",
    docketUrl: "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?293522",
    publishedAt: new Date("2026-12-22T05:33:08Z"),
  });
  assert.equal(
    items[2]?.caption,
    "BRICKLAYERS & TROWEL TRADES INTERNATIONAL PENSION FUND v. G&H MASONRY LLC",
  );
  // The court escapes this caption twice.
  assert.equal(
    items[5]?.caption,
    "PROTECT THE PUBLIC'S TRUST v. U.S. DEPARTMENT OF ENERGY",
  );
});

void test("a criminal docket number drops the defendant suffix, and one docket entry can carry several event names", async () => {
  const { items } = parseCourtFeed(await fixture("nysd"), nysd);
  const flake = items.filter((item) => item.caption === "USA v. Flake et al");
  assert.deepEqual(
    flake.map((item) => item.caseNumber),
    ["1:12-cr-00945", "1:12-cr-00945"],
  );
  assert.equal(flake[0]?.guid, flake[1]?.guid);
  assert.deepEqual(
    flake.map((item) => item.entryType),
    [
      "~Util - Set/Reset Deadlines/Hearings",
      "Revocation of Supervised Release - Interim Hearing",
    ],
  );
  // A text-only entry has no document to cite.
  assert.equal(flake[0]?.documentUrl, null);
});

void test("an appeals court feed item is read with its own docket number shape and time zone", async () => {
  const { items, unreadable } = parseCourtFeed(await fixture("cadc"), cadc);
  assert.equal(unreadable, 0);
  assert.equal(items.length, 4);
  assert.deepEqual(items[0], {
    guid: "https://ecf.cadc.uscourts.gov/n/beam/servlet/TransportRoom?servlet=DocketReportFilter.jsp&caseNum=26-1121&partId=2209593",
    entryType: "Order Filed (CLERK)",
    courtCode: "cadc",
    caseNumber: "26-1121",
    caption: "In re: Children's Health Defense, et al",
    documentUrl: "https://ecf.cadc.uscourts.gov/docs1/01208920401",
    docketUrl:
      "https://ecf.cadc.uscourts.gov/n/beam/servlet/TransportRoom?servlet=DocketReportFilter.jsp&caseNum=26-1121",
    publishedAt: new Date("2026-12-22T00:03:38Z"),
  });
});

void test("a quiet court reads as no notices, while a court with no feed is an error", () => {
  const channel = (body: string) =>
    `<?xml version="1.0"?><rss version="2.0"><channel><title>Recent Entries</title>${body}</channel></rss>`;
  assert.deepEqual(
    parseCourtFeed(
      channel("<description>Docket entries of type: all</description>"),
      dcd,
    ),
    { items: [], unreadable: 0 },
  );
  assert.throws(
    () =>
      parseCourtFeed(
        channel("<description>not configured for feed</description>"),
        cadc,
      ),
    /turned its feed off/,
  );
  // Courts without a public feed answer with an empty body or an HTML page.
  assert.throws(() => parseCourtFeed("", dcd), /not a court RSS feed/);
  assert.throws(
    () => parseCourtFeed("<html><title>301 Moved</title></html>", dcd),
    /not a court RSS feed/,
  );
});

void test("items the parser cannot read are counted, and a feed of only those is an error", () => {
  const item = (title: string) =>
    `<item><title>${title}</title><link>https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1</link><description>[Order]</description><guid>https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1&amp;2</guid><pubDate>Tue, 22 Dec 2026 05:33:08 GMT</pubDate></item>`;
  const feed = (...items: string[]) =>
    `<rss><channel><description>all</description>${items.join("")}</channel></rss>`;
  const mixed = parseCourtFeed(
    feed(item("1:26-cv-00001 A v. B"), item("Scheduled maintenance")),
    dcd,
  );
  assert.equal(mixed.items.length, 1);
  assert.equal(mixed.unreadable, 1);
  // A sealed or miscellaneous matter is listed by number alone.
  assert.equal(
    parseCourtFeed(feed(item("3:26-mc-80347")), dcd).items[0]?.caption,
    "3:26-mc-80347",
  );
  assert.throws(
    () => parseCourtFeed(feed(item("Scheduled maintenance")), dcd),
    /none of 1 feed items/,
  );
});

void test("a notice the court dated in the far future is not read", () => {
  // As ilcd served it on Dec 22, 2026, between items dated that day.
  const ilcd = federalCourt("ilcd")!;
  const item = (pubDate: string) =>
    `<item><title>3:26-cr-30043-1 USA v. Unglesbee</title><link>https://ecf.ilcd.uscourts.gov/cgi-bin/DktRpt.pl?101394</link><description>[Auto docketing digital audio upload] (&#x3C;a href=&#x22;https://ecf.ilcd.uscourts.gov/doc1/06516029636?caseid=101394&#x26;de_seq_num=136&#x22; &#x3E;33&#x3C;/a&#x3E;)</description><guid isPermaLink="true">https://ecf.ilcd.uscourts.gov/cgi-bin/DktRpt.pl?101394&#x26;136</guid><pubDate>${pubDate}</pubDate></item>`;
  const feed = `<rss><channel><description>all</description>${item("Thu, 30 Dec 3926 20:55:08 GMT")}${item("Tue, 22 Dec 2026 01:39:40 GMT")}</channel></rss>`;
  const { items, unreadable } = parseCourtFeed(
    feed,
    ilcd,
    new Date("2026-12-22T02:00:00Z"),
  );
  assert.deepEqual(
    items.map((notice) => notice.publishedAt),
    [new Date("2026-12-22T01:39:40Z")],
  );
  assert.equal(unreadable, 1);
});

void test("a caption the court escaped three times reads as its own characters", () => {
  // As ncmd served it on Dec 22, 2026.
  const xml = `<rss><channel><description>all</description><item><title>1:26-mc-00012 IN RE: APPLICATION PURSUANT TO 28 U.S.C. &#x26;&#x26;#035;0167 1782 &#x26;amp; PUBLIC&#x26;#039;S</title><link>https://ecf.ncmd.uscourts.gov/cgi-bin/DktRpt.pl?1</link><description>[Reply to Response to Motion]</description><guid>https://ecf.ncmd.uscourts.gov/cgi-bin/DktRpt.pl?1&amp;2</guid><pubDate>Tue, 22 Dec 2026 00:09:21 GMT</pubDate></item></channel></rss>`;
  assert.equal(
    parseCourtFeed(xml, federalCourt("ncmd")!).items[0]?.caption,
    "IN RE: APPLICATION PURSUANT TO 28 U.S.C. \u00a7 1782 & PUBLIC'S",
  );
});

void test("an entity for no character stays as written instead of becoming a broken one", () => {
  const caption = (title: string) =>
    parseCourtFeed(
      `<rss><channel><description>all</description><item><title>1:26-cv-00001 ${title}</title><link>https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1</link><description>[Order]</description><guid>https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1</guid><pubDate>Mon, 21 Dec 2026 15:00:00 GMT</pubDate></item></channel></rss>`,
      dcd,
    ).items[0]?.caption;
  assert.equal(caption("A &amp;amp;#0; B"), "A &#0; B");
  assert.equal(caption("A &amp;amp;#55357; B"), "A &#55357; B");
  assert.equal(caption("A &amp;amp;#0167 B"), "A \u00a7 B");
});

void test("a link that leaves the federal courts' own hosts is never stored", () => {
  const { items } = parseCourtFeed(
    `<rss><channel><description>all</description><item><title>1:26-cv-00001 A v. B</title><link>https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1</link><description>[Order] (&lt;a href="https://example.com/doc"&gt;1&lt;/a&gt;)</description><guid>https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1&amp;2</guid><pubDate>Tue, 22 Dec 2026 05:33:08 GMT</pubDate></item></channel></rss>`,
    dcd,
  );
  assert.equal(items[0]?.documentUrl, null);
});

void test("the registry holds each court once and addresses it by its feed format", () => {
  const codes = FEDERAL_COURTS.map((court) => court.code);
  assert.equal(new Set(codes).size, codes.length);
  // The courts where suits against the federal government concentrate lead,
  // so a bounded run reads them first.
  assert.deepEqual(codes.slice(0, 2), ["dcd", "cadc"]);
  assert.equal(dcd.name, "U.S. District Court for the District of Columbia");
  assert.equal(
    COURT_FEEDS[dcd.feed].url(dcd.code),
    "https://ecf.dcd.uscourts.gov/cgi-bin/rss_outside.pl",
  );
  assert.equal(
    COURT_FEEDS[cadc.feed].url(cadc.code),
    "https://ecf.cadc.uscourts.gov/n/beam/servlet/TransportRoom?servlet=RSSGenerator",
  );
  assert.equal(
    normalizeCaseNumber(dcd, " 1:26-cv-02101-ABC "),
    "1:26-cv-02101",
  );
  assert.equal(normalizeCaseNumber(dcd, "1:26-cv-2101"), "1:26-cv-02101");
  assert.equal(normalizeCaseNumber(dcd, "1:26-cv-123456"), "1:26-cv-123456");
  assert.equal(normalizeCaseNumber(dcd, "1:26-cv-1234567"), undefined);
  assert.equal(normalizeCaseNumber(cadc, "26-1121"), "26-1121");
  assert.equal(normalizeCaseNumber(cadc, "1:26-cv-02101"), undefined);
  assert.ok(scrapers.some((scraper) => scraper.id === "federal-courts"));
});

void test("court event names are sorted into major steps, minor steps and noise", () => {
  const significance = (name: string) => classifyEntryType(name).significance;
  assert.deepEqual(classifyEntryType("Complaint"), {
    significance: "major",
    plain: "Someone filed the lawsuit.",
  });
  assert.deepEqual(
    classifyEntryType("Order on Motion for Preliminary Injunction"),
    {
      significance: "major",
      plain:
        "The judge decided whether to pause the challenged action while the case goes on.",
    },
  );
  assert.equal(
    classifyEntryType("Motion for Temporary Restraining Order").plain,
    "One side asked the judge to pause the challenged action.",
  );
  assert.equal(
    classifyEntryType("Order on Motion for TRO").plain,
    "The judge decided whether to pause the challenged action for a short time.",
  );
  for (const name of [
    "Order on Motion for TRO",
    "Order on Motion to Dismiss",
    "Order on Motion for Summary Judgment",
    "Judgment",
    "Dismissing Case",
    "Notice of Appeal",
    "Unpublished per curiam opinion filed",
    "Notice of Voluntary Dismissal",
    "Petition for Writ of Habeas Corpus",
  ])
    assert.equal(significance(name), "major", name);
  for (const name of [
    "Status Report",
    "Memorandum in opposition to motion",
    "Order",
    "Order Filed (CLERK)",
    "Dismiss",
    "Summary Judgment",
    "Answer to Complaint",
    "Amended Complaint",
    "Initial Appearance",
  ])
    assert.equal(significance(name), "minor", name);
  for (const name of [
    "Notice of Appearance",
    "Set/Reset Deadlines",
    "Summons Issued",
    "Order on Motion for Leave to Appear Pro Hac Vice",
    "Case Assigned/Reassigned",
    "Judgment Returned Executed",
  ])
    assert.equal(significance(name), "noise", name);
});

void test("a narrow event name wins over the broad one it contains", () => {
  assert.equal(
    classifyEntryType("Order on Motion for Extension of Time to File")
      .significance,
    "minor",
  );
  assert.equal(
    classifyEntryType("Reply to opposition to motion").plain,
    "One side answered the other side's arguments.",
  );
  assert.equal(
    classifyEntryType("Waiver of Indictment").plain,
    "Waiver of Indictment",
  );
});

// Event names from the 86 feeds read on Dec 22, 2026.
void test("a ruling or a decision the court entered is never dropped as paperwork", () => {
  const ORDER = "The court issued an order.";
  const RULED = "The judge ruled on a request from one side.";
  for (const [name, expected] of [
    ["1 - Order", minorStep(ORDER)],
    ["2 - Minute Order", minorStep(ORDER)],
    ["1 - Text Only Order", minorStep(ORDER)],
    [
      "1 - Sentencing Held",
      minorStep("The court held the hearing to decide a punishment."),
    ],
    [
      "Judgment - Terminate Case",
      majorStep("The court gave its final decision."),
    ],
    ["~Util - Case Stayed", minorStep("The court marked the case as on hold.")],
    [
      "Magistrate Judge Findings & Recommendation",
      minorStep("A magistrate judge advised the judge how to rule."),
    ],
    [
      "Objection to Magistrate Judge Report and Recommendations",
      minorStep("One side asked the judge to overrule a magistrate judge."),
    ],
    ["Order on Appeal of Magistrate Judge Decision", minorStep(RULED)],
    ["Order on Motion to Disqualify Counsel", minorStep(RULED)],
    ["Order on Motion for Certificate of Appealability", minorStep(RULED)],
    [
      "Order on Petition for Writ of Habeas Corpus",
      majorStep("The judge decided whether to order a person's release."),
    ],
    [
      "Order of Remand to State Court",
      majorStep("The court sent the case back to a state court."),
    ],
  ] as const)
    assert.deepEqual(classifyEntryType(name), expected, name);
});

void test("a request, a draft or a notice is never described as the ruling it asks for", () => {
  const DRAFT = "One side sent the judge a draft to consider.";
  const FIX = "The court told the filer to fix a filing.";
  for (const [name, expected] of [
    ["Proposed Jury Verdict", minorStep(DRAFT)],
    ["Proposed Verdict Form", minorStep(DRAFT)],
    ["Jury Verdict (Proposed)", minorStep(DRAFT)],
    [
      "Partial Summary Judgment",
      minorStep(
        "One side asked the judge to decide all or part of the case without a trial.",
      ),
    ],
    [
      "Alter Judgment",
      minorStep("One side asked the judge to change a decision."),
    ],
    [
      "Set Aside Judgment",
      minorStep("One side asked the judge to change a decision."),
    ],
    [
      "Enforce Judgment",
      minorStep("One side asked the judge to enforce a decision."),
    ],
    [
      "Request for Default Judgment",
      minorStep(
        "One side asked to win because the other side did not respond.",
      ),
    ],
    [
      "Response in Opposition to Motion for Summary Judgment",
      minorStep("One side told the judge why a request should be denied."),
    ],
    [
      "Notice to Attorney Regarding Deficient Proposed Satisfaction of Judgment",
      minorStep(FIX),
    ],
    [
      "Notice to Attorney Regarding Deficient Voluntary Dismissal",
      minorStep(FIX),
    ],
    [
      "Order on Motion for Extension of Time Non-Dispositive",
      minorStep("The judge decided whether to give one side more time."),
    ],
    [
      "Notice of Intent to File Dispositive Motions",
      minorStep("One side told the court what it plans to do."),
    ],
    [
      "Objections to non-dispositive Mag. Judge Order",
      minorStep("One side asked the judge to overrule a magistrate judge."),
    ],
  ] as const)
    assert.deepEqual(classifyEntryType(name), expected, name);
});

// Event names from the 86 feeds read on Dec 22, 2026, unless marked.
void test("a request or a clerk's record is never described as the court acting", () => {
  const ASKED = "One side asked the judge for an order.";
  const SEND_BACK = "One side asked the judge to send the case back.";
  const APPEAL_STEP = "The court recorded a step in an appeal.";
  const PUNISHMENT = "One side asked the judge to change a punishment.";
  for (const [name, expected] of [
    ["Remand to State Court", minorStep(SEND_BACK)],
    ["Remand to Agency", minorStep(SEND_BACK)],
    ["Remand Case to State Court", minorStep(SEND_BACK)],
    ["Remand Case to US Agency", minorStep(SEND_BACK)],
    ["Remand", minorStep(SEND_BACK)],
    ["Motion Remand to State Court", minorStep(SEND_BACK)],
    ["Appeal Number from USCA", minorStep(APPEAL_STEP)],
    ["Appeal Fee Payment Request", minorStep(APPEAL_STEP)],
    ["Appeal Processed to USCA", minorStep(APPEAL_STEP)],
    ["Appeal Record Retrieved by USCA", minorStep(APPEAL_STEP)],
    ["Appeal Record Sent to USCA", minorStep(APPEAL_STEP)],
    ["Appeal Case Number Assigned", minorStep(APPEAL_STEP)],
    ["Appeal Fee Paid via Pay.gov", minorStep(APPEAL_STEP)],
    ["Appeal Instructions", minorStep(APPEAL_STEP)],
    // Probe name, not in the feeds.
    ["Appeal Bond", minorStep(APPEAL_STEP)],
    [
      "Appeal Brief (Social Security-Govt)",
      minorStep("One side filed its written arguments."),
    ],
    [
      "Appeal In Forma Pauperis",
      minorStep("A person asked to appeal without paying court fees."),
    ],
    [
      "USCA Order (NOT Judgment/Mandate)",
      minorStep("The appeals court issued an order."),
    ],
    [
      "Motion to Recall Mandate",
      minorStep(
        "One side asked the appeals court to take back its final decision.",
      ),
    ],
    [
      "Mandate Stayed",
      minorStep("The appeals court held back its final decision for now."),
    ],
    [
      "Judgment of Acquittal",
      minorStep("One side asked the judge to find the person not guilty."),
    ],
    [
      "Judgment under Rule 54(b)",
      minorStep("One side asked for a final decision on part of the case."),
    ],
    [
      "Judgment under Rule 54b",
      minorStep("One side asked for a final decision on part of the case."),
    ],
    [
      "Judgment Debtor Exam",
      minorStep("The winning side took a step to collect what it is owed."),
    ],
    [
      "Default Judgment - by the Court",
      minorStep(
        "The court ruled for one side because the other did not respond.",
      ),
    ],
    [
      "Default Judgment - by the Clerk",
      minorStep(
        "The court ruled for one side because the other did not respond.",
      ),
    ],
    [
      "Motion for Voluntary Dismissal",
      minorStep("The side that sued asked the judge to let it drop the case."),
    ],
    ["Reopen Case", minorStep("One side asked the judge to reopen the case.")],
    [
      "Complaint Amended",
      minorStep("The side that sued filed a changed version of the lawsuit."),
    ],
    [
      "Complaint, Amended",
      minorStep("The side that sued filed a changed version of the lawsuit."),
    ],
    [
      "Complaint - Amended",
      minorStep("The side that sued filed a changed version of the lawsuit."),
    ],
    ["Protective Order", minorStep(ASKED)],
    ["For Order", minorStep(ASKED)],
    ["Requesting Order", minorStep(ASKED)],
    ["Motion for Order", minorStep(ASKED)],
    ["Reduce Sentence", minorStep(PUNISHMENT)],
    ["Reduce Sentence - Amendment 821", minorStep(PUNISHMENT)],
    [
      "Motion to Vacate/Set Aside/Correct Sentence (2255)",
      minorStep(PUNISHMENT),
    ],
    [
      "Extension of Time to File Responsive Pleading",
      minorStep("One side asked for more time."),
    ],
    [
      "Interpleader Deposit Received - 28USC1335",
      minorStep("Interpleader Deposit Received - 28USC1335"),
    ],
    [
      "Response in Opposition to Motion for Preliminary Injunction",
      minorStep("One side told the judge why a request should be denied."),
    ],
    [
      "Proposed Temporary Restraining Order",
      minorStep("One side sent the judge a draft to consider."),
    ],
    [
      "Preliminary Injunction Hearing",
      minorStep("The court set or held a hearing."),
    ],
    [
      "Proposed Order to Show Cause Without Emergency Relief",
      minorStep("One side sent the judge a draft to consider."),
    ],
    // Probe names, not in the feeds.
    [
      "Set Aside Verdict and Terminate Motions",
      minorStep("One side asked the judge to change a decision."),
    ],
    ["Judgment NOV", minorStep("One side asked the judge to rule for it now.")],
  ] as const)
    assert.deepEqual(classifyEntryType(name), expected, name);
});

void test("only a whole-case ending uses the sentences that close a case", () => {
  const ENDED = "The court ended the case.";
  const SOME_OR_ALL = "The court dismissed some or all of the case.";
  const PART = "Some claims or parties were dropped from the case.";
  for (const [name, expected] of [
    ["Order 60-Day Administrative Termination", majorStep(ENDED)],
    ["Closed Dismissed", majorStep(ENDED)],
    ["Dismissal - Case", majorStep(ENDED)],
    ["Dismissal Order", majorStep(ENDED)],
    ["Order Dismissing Pro Se Case", majorStep(ENDED)],
    [
      "Civil case terminated for plaintiff's failure to pay initial partial filing fee",
      majorStep(ENDED),
    ],
    ["Order Dismissing/Closing Case or Party", majorStep(SOME_OR_ALL)],
    ["Order Dismissing Case/Party (LR41.3)", majorStep(SOME_OR_ALL)],
    ["Clerk's Order Dismissing Case/Party", majorStep(SOME_OR_ALL)],
    ["Dismissal of Party", majorStep("The court dismissed part of the case.")],
    [
      "Notice of Voluntary Dismissal - Party Only (Not Entire Case)",
      majorStep(PART),
    ],
    ["Notice of Voluntary Dismissal Party(s)", majorStep(PART)],
    [
      "Voluntary Dismissal of Party(ies) (Pursuant to FRCP 41a(1))",
      majorStep(PART),
    ],
    // Probe name, not in the feeds.
    ["Partial Stipulation of Dismissal", majorStep(PART)],
    [
      "Notice of Voluntary Dismissal (Party/Case)",
      majorStep("The side that sued dropped some or all of the case."),
    ],
    [
      "Order of Dismissal of Appeal by USCA",
      majorStep("The appeals court ended the appeal."),
    ],
    [
      "Order on Motion to Dismiss Party",
      majorStep("The judge decided whether to drop part of the case."),
    ],
    [
      "Order on Motion to Dismiss Counts/Claims",
      majorStep("The judge decided whether to drop part of the case."),
    ],
    [
      "Order on Motion to Dismiss Indictment/Information",
      majorStep(
        "The judge decided whether to drop some or all of the charges.",
      ),
    ],
    ["USCA Judgment", majorStep("The appeals court made a decision.")],
    [
      "USCA Judgment (Use if Mandate will follow)",
      majorStep("The appeals court made a decision."),
    ],
    [
      "Appeal Order/Opinion/Judgment",
      majorStep("The appeals court made a decision."),
    ],
    ["Consent Judgment", majorStep("The court gave its final decision.")],
    [
      "USCA Mandate",
      majorStep(
        "The appeals court sent its final decision to the lower court.",
      ),
    ],
    [
      "Notice of Appeal",
      majorStep("One side asked a higher court to review a decision."),
    ],
  ] as const)
    assert.deepEqual(classifyEntryType(name), expected, name);
});

void test("the court's own remand and reopening are major steps", () => {
  const REOPENED = majorStep("The court reopened the case.");
  for (const [name, expected] of [
    ["Order Reopening Case", REOPENED],
    ["~Util - Case Reopened", REOPENED],
    ["Case Reopened", REOPENED],
    [
      "Order on Motion to Reopen Case",
      majorStep("The judge decided whether to reopen the case."),
    ],
    [
      "Order Remanding Case",
      majorStep("The court sent the case back to another court or agency."),
    ],
    [
      "Case Remanded Out - U.S. Agency",
      majorStep("The court sent the matter back to the government agency."),
    ],
    [
      "Order on Motion to Remand",
      majorStep(
        "The judge decided whether to send the case back to another court or agency.",
      ),
    ],
    [
      "Order on Motion to Remand to State Court",
      majorStep(
        "The judge decided whether to send the case back to a state court.",
      ),
    ],
    // Probe names, not in the feeds.
    [
      "Proposed Order to Show Cause With Emergency Relief",
      majorStep("One side asked the judge for urgent help."),
    ],
    [
      "Order Dismissing Case and Directing Clerk to Prepare Transcript",
      majorStep("The court ended the case."),
    ],
    [
      "Order Granting Motion to Withdraw as Attorney and Dismissing Case",
      majorStep("The court ended the case."),
    ],
    ["Jury Verdict - Transcript", majorStep("The trial ended with a verdict.")],
  ] as const)
    assert.deepEqual(classifyEntryType(name), expected, name);
});

void test("a request filed after a step is not shown as the case's status", () => {
  const data = buildWatchedCase(dcd, "1:26-cv-02101", [
    notice("1", "Complaint", "2026-12-01T15:00:00Z"),
    notice("40", "Proposed Jury Verdict", "2026-12-20T15:00:00Z"),
    notice("41", "Request for Default Judgment", "2026-12-21T15:00:00Z"),
  ]);
  assert.equal(data?.status, "Someone filed the lawsuit.");
});

void test("no order or judgment in the saved feeds is dropped as paperwork", async () => {
  const names = (
    await Promise.all(
      [dcd, nysd, cadc].map(
        async (court) => parseCourtFeed(await fixture(court.code), court).items,
      ),
    )
  )
    .flat()
    .map((item) => item.entryType)
    .filter((name) => /order|judgment/i.test(name));
  assert.ok(names.length > 0);
  for (const name of names)
    assert.notEqual(classifyEntryType(name).significance, "noise", name);
});

void test("courts' decorations on an event name do not change its class", () => {
  assert.deepEqual(classifyEntryType(".Order"), classifyEntryType("Order"));
  assert.equal(
    classifyEntryType("~Util - Set/Reset Hearings").significance,
    "noise",
  );
  assert.equal(
    classifyEntryType("1 - Common Prompts (Text Only)").significance,
    "noise",
  );
});

void test("an event name no pattern knows is kept as a minor step under the court's own words", () => {
  assert.deepEqual(classifyEntryType("Brady v. Maryland - Tucson"), {
    significance: "minor",
    plain: "Brady v. Maryland - Tucson",
  });
});

void test("every plain label fits a status line and the reader rules' sentence length", () => {
  for (const { plain } of ENTRY_CLASSES) {
    // `court_case.status` is varchar(100).
    assert.ok(plain.length <= 100, plain);
    for (const sentence of plain.split(/(?<=\.)\s+/))
      assert.ok(sentence.split(/\s+/).length <= 20, sentence);
  }
});

void test("shouted captions are recased and captions already in mixed case are left alone", () => {
  assert.equal(
    readableCaption("WISHNICK et al v. U.S. DEPARTMENT OF COMMERCE et al"),
    "Wishnick et al v. U.S. Department of Commerce et al",
  );
  assert.equal(
    readableCaption(
      "BRICKLAYERS & TROWEL TRADES INTERNATIONAL PENSION FUND v. G&H MASONRY LLC",
    ),
    "Bricklayers & Trowel Trades International Pension Fund v. G&H Masonry LLC",
  );
  assert.equal(readableCaption("USA v. LOVE-PETTIS"), "USA v. Love-Pettis");
  assert.equal(
    readableCaption("In re: Children's Health Defense, et al"),
    "In re: Children's Health Defense, et al",
  );
  assert.equal(
    readableCaption("CHILDREN'S HEALTH DEFENSE v. FDA"),
    "Children's Health Defense v. FDA",
  );
});

const notice = (
  guid: string,
  entryType: string,
  publishedAt: string,
  documentUrl: string | null = `https://ecf.dcd.uscourts.gov/doc1/${guid}`,
): CourtFeedItem => ({
  guid: `https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?293522&${guid}`,
  entryType,
  courtCode: "dcd",
  caseNumber: "1:26-cv-02101",
  caption: "WISHNICK et al v. U.S. DEPARTMENT OF COMMERCE et al",
  documentUrl,
  docketUrl: "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?293522",
  publishedAt: new Date(publishedAt),
});

const notices = [
  notice("1", "Complaint", "2026-12-01T15:00:00Z"),
  notice("2", "Notice of Appearance", "2026-12-02T15:00:00Z"),
  notice("3", "Preliminary Injunction", "2026-12-03T15:00:00Z"),
  notice(
    "9",
    "Order on Motion for Preliminary Injunction",
    "2026-12-10T15:00:00Z",
  ),
  notice("9", "Set/Reset Deadlines", "2026-12-10T15:00:00Z"),
  notice("9", "Scheduling Order", "2026-12-10T15:00:00Z"),
  notice("12", "Status Report", "2026-12-20T15:00:00Z", null),
];

void test("a watched case is stored as a newest-first timeline in plain words", () => {
  const data = buildWatchedCase(dcd, "1:26-cv-02101", notices);
  assert.ok(data);
  assert.equal(
    data.title,
    "Wishnick et al v. U.S. Department of Commerce et al",
  );
  assert.equal(data.court, "U.S. District Court for the District of Columbia");
  assert.equal(data.caseNumber, "1:26-cv-02101");
  assert.equal(
    data.url,
    "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?293522",
  );
  // The newest notice is a minor one; the status stays on the last major step.
  assert.equal(
    data.status,
    "The judge decided whether to pause the challenged action while the case goes on.",
  );
  assert.deepEqual(data.filedDate, new Date("2026-12-20T15:00:00Z"));
  assert.equal(data.sourceKind, "docket_feed");
  assert.equal(
    data.fullText,
    [
      "Source: https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?293522",
      "Wishnick et al v. U.S. Department of Commerce et al — 1:26-cv-02101 — U.S. District Court for the District of Columbia",
      "Latest major step (2026-12-10): The judge decided whether to pause the challenged action while the case goes on.",
      "Court filings (newest first). Each line is the court's public notice that something was filed. The documents need a paid court account and were not read.",
      "- 2026-12-20: The two sides told the judge where the case stands. [Status Report] (https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?293522)",
      "- 2026-12-10: The judge decided whether to pause the challenged action while the case goes on. [Order on Motion for Preliminary Injunction; Scheduling Order] (https://ecf.dcd.uscourts.gov/doc1/9)",
      "- 2026-12-03: The court recorded a step on a request to pause the challenged action. [Preliminary Injunction] (https://ecf.dcd.uscourts.gov/doc1/3)",
      "- 2026-12-01: Someone filed the lawsuit. [Complaint] (https://ecf.dcd.uscourts.gov/doc1/1)",
    ].join("\n"),
  );
});

void test("the timeline cites the docket the way court source text is cited", () => {
  const data = buildWatchedCase(dcd, "1:26-cv-02101", notices);
  const [document, ...rest] = courtSourceDocuments(
    data?.fullText ?? "",
    "unused",
  );
  assert.deepEqual(rest, []);
  assert.equal(
    document?.url,
    "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?293522",
  );
});

void test("the same notices give the same timeline in any order, so an unchanged case is not rewritten", () => {
  assert.deepEqual(
    buildWatchedCase(dcd, "1:26-cv-02101", [...notices].reverse()),
    buildWatchedCase(dcd, "1:26-cv-02101", notices),
  );
});

void test("a case with nothing but routine paperwork has no timeline yet, and one with no major step has no status", () => {
  assert.equal(
    buildWatchedCase(dcd, "1:26-cv-02101", [
      notice("2", "Notice of Appearance", "2026-12-02T15:00:00Z"),
    ]),
    undefined,
  );
  assert.equal(
    buildWatchedCase(dcd, "1:26-cv-02101", [
      notice("12", "Status Report", "2026-12-20T15:00:00Z"),
    ])?.status,
    undefined,
  );
});

void test("an unknown event is shown once, under the court's own name", () => {
  const data = buildWatchedCase(dcd, "1:26-cv-02101", [
    notice("4", "Letter", "2026-12-04T15:00:00Z"),
  ]);
  assert.match(
    data?.fullText ?? "",
    /\n- 2026-12-04: Letter \(https:\/\/ecf\.dcd\.uscourts\.gov\/doc1\/4\)$/,
  );
});

void test("one court's failed feed does not stop the other courts from being stored", async () => {
  const stored: string[] = [];
  const failed = await ingestCourtFeeds([dcd, nysd, cadc], {
    fetch: (court) => {
      if (court.code === "nysd") throw new Error("HTTP 503");
      return Promise.resolve({
        items: [{ ...notices[0]!, courtCode: court.code }],
        unreadable: 0,
      });
    },
    store: (items) => {
      stored.push(...items.map((item) => item.courtCode));
      return Promise.resolve(items.length);
    },
  });
  assert.deepEqual(failed, ["nysd"]);
  assert.deepEqual(stored.sort(), ["cadc", "dcd"]);
});
