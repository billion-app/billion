import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { courtSourceDocuments } from "@acme/validators";

import type { CourtFeedItem } from "./federal-courts-feed.js";
import { scrapers } from "../scrapers.js";
import { buildWatchedCase, readableCaption } from "./federal-courts-case.js";
import {
  caseContext,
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
const closingStep = (plain: string) => ({
  significance: "major",
  plain,
  caseEffect: "closes",
});
const reopeningStep = (plain: string) => ({
  significance: "major",
  plain,
  caseEffect: "reopens",
});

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
    defendant: null,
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

void test("a criminal docket number keeps the defendant's number apart from the case number, and one docket entry can carry several event names", async () => {
  const { items } = parseCourtFeed(await fixture("nysd"), nysd);
  const flake = items.filter((item) => item.caption === "USA v. Flake et al");
  assert.deepEqual(
    flake.map((item) => item.caseNumber),
    ["1:12-cr-00945", "1:12-cr-00945"],
  );
  assert.deepEqual(
    flake.map((item) => item.defendant),
    [1, 1],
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
    defendant: null,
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
      closingStep("The court gave its final decision."),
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
    ["Closed Dismissed", closingStep(ENDED)],
    ["Dismissal - Case", closingStep(ENDED)],
    ["Dismissal Order", closingStep(ENDED)],
    ["Order Dismissing Pro Se Case", closingStep(ENDED)],
    [
      "Civil case terminated for plaintiff's failure to pay initial partial filing fee",
      closingStep(ENDED),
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
    ["Consent Judgment", closingStep("The court gave its final decision.")],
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

// Names from the Dec 22, 2026 feeds unless marked as probes. Each one reads
// as the court ending the case if a closing rule above its own rule sees it.
void test("a request, a draft, an appeal or advice about an ending never reads as the ending", () => {
  for (const [name, expected] of [
    [
      "Joint Motion for Voluntary Dismissal",
      minorStep("The side that sued asked the judge to let it drop the case."),
    ],
    [
      "Unopposed Motion for Voluntary Dismissal",
      minorStep("The side that sued asked the judge to let it drop the case."),
    ],
    [
      "Proposed Stipulation of Dismissal",
      minorStep("One side sent the judge a draft to consider."),
    ],
    [
      "Notice of Appeal of Order of Dismissal",
      majorStep("One side asked a higher court to review a decision."),
    ],
    [
      "Appeal of Order Dismissing Case",
      majorStep("One side asked a higher court to review a decision."),
    ],
    [
      "Report and Recommendation re Order of Dismissal",
      minorStep("A magistrate judge advised the judge how to rule."),
    ],
    [
      "Motion to Vacate Order of Dismissal",
      minorStep("One side asked the judge to change a decision."),
    ],
    [
      "Order Vacating Order of Dismissal",
      reopeningStep("The court reopened the case."),
    ],
    ["Judgment Vacated", reopeningStep("The court reopened the case.")],
  ] as const)
    assert.deepEqual(classifyEntryType(name), expected, name);
});

void test("an ending that covers only part of the case, or only for now, does not close it", () => {
  const PART = "The court dismissed part of the case.";
  const FOR_NOW = majorStep("The court closed the case for now.");
  for (const [name, expected] of [
    ["Order of Dismissal of Counts", majorStep(PART)],
    [
      "Order Dismissing Case Without Prejudice as to Defendant",
      majorStep(PART),
    ],
    [
      "Partial Dismissal",
      majorStep("Some claims or parties were dropped from the case."),
    ],
    [
      "Stipulation of Dismissal as to Certain Defendants",
      majorStep("Some claims or parties were dropped from the case."),
    ],
    [
      "Case Terminated as to Defendant",
      majorStep("The court closed one person's part of the case."),
    ],
    ["Partial Judgment", majorStep("The court decided part of the case.")],
    ["Order for Administrative Case Closing", FOR_NOW],
    ["Administrative Closing Order", FOR_NOW],
    ["Administratively Closing Case", FOR_NOW],
    ["Order of Dismissal or Administrative Closure", FOR_NOW],
    ["Order 60-Day Administrative Termination", FOR_NOW],
    [
      "Order to Dismiss on Settlement",
      closingStep("The court ended the case."),
    ],
    ["Settlement Order of Dismissal", closingStep("The court ended the case.")],
  ] as const)
    assert.deepEqual(classifyEntryType(name), expected, name);
});

void test("a judgment that is not the decision of the case says what it decides", () => {
  for (const [name, expected] of [
    [
      "Judgment of Forfeiture",
      majorStep("The court ruled that the government can keep the property."),
    ],
    [
      "Judgment - Attorney Fees",
      minorStep(
        "The court decided what one side pays for the other's lawyers.",
      ),
    ],
    [
      "Clerk's Judgment on Attorney Fees",
      minorStep(
        "The court decided what one side pays for the other's lawyers.",
      ),
    ],
    [
      "Judgment under Sentence 4/6",
      majorStep("The court sent the matter back to the government agency."),
    ],
    // dcd 1:24-cr-00276: no reading of "error code" is safe to put in words.
    ["Judgment - Error Code", minorStep("Judgment - Error Code")],
  ] as const)
    assert.deepEqual(classifyEntryType(name), expected, name);
});

void test("a probation officer's petition about supervised release is kept", () => {
  for (const name of [
    "Prob 12C Petition for Warrant / Summons",
    "PROB 12C Petition for Warrant or Summons – Supervised Offender",
    "Unrestricted Petition for Warrant/Summons - 12C",
    "Petition for Warrant or Summons for Offender Under Supervision and Order (12C)",
    "Probation Form 12c/Emergency Form 12c-2",
  ])
    assert.deepEqual(
      classifyEntryType(name),
      majorStep(
        "A probation officer told the judge a person may have broken release rules.",
      ),
      name,
    );
  // Form G-112C is a visiting lawyer's application, not a petition.
  assert.equal(
    classifyEntryType(
      "Notice of Deficiency in Electronically filed Pro Hac Vice Application (G-112C) - optional html form",
    ).significance,
    "noise",
  );
});

const docket = (court: string, id: number) =>
  `https://ecf.${court}.uscourts.gov/cgi-bin/DktRpt.pl?${id}`;
const inCase = (
  caseNumber: string,
  caption: string,
  defendants: (number | null)[] = [null],
) =>
  caseContext(
    caseNumber,
    defendants.map((defendant) => ({ caption, defendant })),
  );

type FeedLine = readonly [
  title: string,
  docketId: number,
  seq: number,
  event: string,
  pubDate: string,
];
/** A feed as a court serves it, read the way the hourly job reads it. */
const servedFeed = (code: string, ...items: FeedLine[]) => {
  const court = federalCourt(code)!;
  const xml = `<rss><channel><description>all</description>${items
    .map(
      ([title, docketId, seq, event, pubDate]) =>
        `<item><title>${title}</title><link>${docket(code, docketId)}</link><description>[${event}]</description><guid>${docket(code, docketId)}&amp;${seq}</guid><pubDate>${pubDate}</pubDate></item>`,
    )
    .join("")}</channel></rss>`;
  return parseCourtFeed(xml, court, new Date("2026-12-23T00:00:00Z")).items;
};
const watchedFromFeed = (
  code: string,
  caseNumber: string,
  ...items: FeedLine[]
) =>
  buildWatchedCase(federalCourt(code)!, caseNumber, servedFeed(code, ...items));

void test("a dismissal on a grouped (MDL) docket ends one member case, never the group", () => {
  const DISMISSED = minorStep("One of the cases grouped here was dismissed.");
  for (const [caseNumber, caption, name] of [
    [
      "2:18-mn-02873",
      "In Re Aqueous Film-Forming Foams Products Liability Litigation MDL 2873",
      "Notice of Voluntary Dismissal",
    ],
    [
      "2:18-mn-02873",
      "In Re Aqueous Film-Forming Foams Products Liability Litigation MDL 2873",
      "Stipulation of Dismissal",
    ],
    [
      "2:10-md-02179",
      'In Re: Oil Spill by the Oil Rig "Deepwater Horizon" in the Gulf of Mexico, on April 20, 2010',
      "Order Dismissing Case",
    ],
    [
      "1:23-md-03083",
      "IN RE: MOVEit Customer Data Security Breach Litigation",
      "Stipulation of Dismissal",
    ],
    [
      "2:25-ml-03144",
      "In Re: Tiktok, Inc., Minor Privacy Litigation",
      "Notice of Voluntary Dismissal (Party/Case)",
    ],
  ] as const)
    assert.deepEqual(
      classifyEntryType(name, inCase(caseNumber, caption)),
      DISMISSED,
      `${caseNumber} ${name}`,
    );
  assert.deepEqual(
    classifyEntryType(
      "Judgment",
      inCase("2:18-mn-02873", "In Re Aqueous Film-Forming Foams"),
    ),
    minorStep("The court decided one of the cases grouped here."),
  );

  const scd = federalCourt("scd")!;
  const afff = (guid: string, entryType: string, publishedAt: string) => ({
    ...notice(guid, entryType, publishedAt),
    courtCode: "scd",
    caseNumber: "2:18-mn-02873",
    caption:
      "In Re Aqueous Film-Forming Foams Products Liability Litigation MDL 2873",
    docketUrl: docket("scd", 245563),
  });
  const data = buildWatchedCase(scd, "2:18-mn-02873", [
    afff("1", "Order on Motion to Dismiss", "2026-12-01T15:00:00Z"),
    afff("2", "Notice of Voluntary Dismissal", "2026-12-21T20:26:36Z"),
    afff("3", "Stipulation of Dismissal", "2026-12-21T21:21:06Z"),
  ]);
  assert.equal(
    data?.status,
    "The judge decided whether to end the case early.",
  );
  assert.doesNotMatch(data?.fullText ?? "", /dropped the case|ended the case/);
});

void test("a judgment for one of several defendants decides only that person's part", () => {
  const ONE = majorStep(
    "The court sentenced or decided one person's part of the case.",
  );
  // ord 3:24-cr-00383 entered two of these 20 minutes apart.
  assert.deepEqual(
    classifyEntryType(
      "Judgment & Commitment",
      inCase("3:24-cr-00383", "USA v. Dumitru et al"),
    ),
    ONE,
  );
  // akd 3:26-cr-00106: three defendants, one caption, a docket each.
  const holmes = inCase("3:26-cr-00106", "USA v. Holmes", [1, 2, 3]);
  assert.deepEqual(classifyEntryType("Judgment", holmes), ONE);
  assert.deepEqual(
    classifyEntryType("Criminal Case Terminated", holmes),
    majorStep("The court closed one person's part of the case."),
  );
  assert.deepEqual(
    classifyEntryType("Judgment", inCase("0:25-cr-00496", "USA v. Perkins")),
    closingStep("The court gave its final decision."),
  );

  const ord = federalCourt("ord")!;
  const dumitru = (guid: string, entryType: string, publishedAt: string) => ({
    ...notice(guid, entryType, publishedAt),
    courtCode: "ord",
    caseNumber: "3:24-cr-00383",
    caption: "USA v. Dumitru et al",
  });
  assert.equal(
    buildWatchedCase(ord, "3:24-cr-00383", [
      dumitru("1", "Judgment & Commitment", "2026-12-22T00:06:17Z"),
      dumitru("2", "Judgment & Commitment", "2026-12-22T00:25:53Z"),
    ])?.status,
    "The court sentenced or decided one person's part of the case.",
  );
});

// casd and nynd served these on Dec 21-22, 2026, with no notice from any
// other defendant in the same window.
void test("a judgment on one defendant's docket decides only that person's part, even when no other defendant's notice is stored", () => {
  const ONE = "The court sentenced or decided one person's part of the case.";
  for (const [code, caseNumber, items] of [
    [
      "casd",
      "3:24-cr-02434",
      [
        [
          "3:24-cr-02434-3 USA v. Hurtado",
          798421,
          1010,
          "Judgment",
          "Tue, 22 Dec 2026 02:31:51 GMT",
        ],
        [
          "3:24-cr-02434-3 USA v. Hurtado",
          798421,
          1008,
          "Probation - Addendum",
          "Mon, 21 Dec 2026 18:38:58 GMT",
        ],
      ],
    ],
    [
      "casd",
      "3:24-cr-02392",
      [
        [
          "3:24-cr-02392-2 USA v. Sao",
          797924,
          381,
          "Judgment",
          "Tue, 22 Dec 2026 02:26:33 GMT",
        ],
      ],
    ],
    [
      "nynd",
      "3:22-cr-00358",
      [
        [
          "3:22-cr-00358-9 USA v. SEALED",
          135659,
          1746,
          "Amended Judgment",
          "Mon, 21 Dec 2026 17:44:12 GMT",
        ],
      ],
    ],
  ] as const) {
    const data = watchedFromFeed(code, caseNumber, ...items);
    assert.equal(data?.status, ONE, `${code} ${caseNumber}`);
    assert.doesNotMatch(data?.fullText ?? "", /final decision/);
  }
  // Defendant 1 alone, with no "et al", is the whole case.
  assert.equal(
    watchedFromFeed("casd", "3:26-cr-00001", [
      "3:26-cr-00001-1 USA v. Perkins",
      900001,
      40,
      "Judgment",
      "Tue, 22 Dec 2026 02:26:33 GMT",
    ])?.status,
    "The court gave its final decision.",
  );
});

void test("a caption that misspells or punctuates et al still names several parties", () => {
  const ONE = majorStep(
    "The court sentenced or decided one person's part of the case.",
  );
  for (const caption of [
    // innd 2:21-cr-00020, as the court wrote it.
    "USA v. Arch et el",
    "USA v. Arch et. al.",
    "USA v. Arch, et al.",
    "USA v. Arch et.al",
  ])
    assert.deepEqual(
      classifyEntryType("Judgment", inCase("2:21-cr-00020", caption)),
      ONE,
      caption,
    );
  assert.deepEqual(
    classifyEntryType("Judgment", inCase("2:21-cr-00020", "USA v. Etelson")),
    closingStep("The court gave its final decision."),
  );
});

// almd and flmd entered each pair under one docket entry on Dec 21, 2026.
void test("a docket entry that explains a decision and ends the case reads as ending it", () => {
  const ENDED = "The court ended the case.";
  for (const [code, caseNumber, caption, docketId, names] of [
    [
      "almd",
      "2:26-cv-00412",
      "Simmons v. NewRez, LLC et al",
      90664,
      ["Order Dismissing Case", "Memorandum Opinion and Order"],
    ],
    [
      "flmd",
      "2:26-cv-03274",
      "Shevchenko v. Warden, Glades County Detention Center et al. (Glades)",
      471357,
      ["Order Dismissing Case", "Opinion and order"],
    ],
  ] as const) {
    const data = watchedFromFeed(
      code,
      caseNumber,
      ...names.map(
        (name) =>
          [
            `${caseNumber} ${caption}`,
            docketId,
            33,
            name,
            "Mon, 21 Dec 2026 18:28:15 GMT",
          ] as const,
      ),
    );
    assert.equal(data?.status, ENDED, `${code} ${caseNumber}`);
    assert.match(data?.fullText ?? "", new RegExp(`: ${ENDED} \\[`));
  }
  // Probe pair: a reopening outranks the opinion that explains it.
  assert.equal(
    watchedFromFeed(
      "dcd",
      "1:26-cv-02101",
      [
        "1:26-cv-02101 A v. B",
        1,
        90,
        "Memorandum Opinion",
        "Mon, 21 Dec 2026 18:28:15 GMT",
      ],
      [
        "1:26-cv-02101 A v. B",
        1,
        90,
        "Order Reopening Case",
        "Mon, 21 Dec 2026 18:28:15 GMT",
      ],
    )?.status,
    "The court reopened the case.",
  );
  // On a grouped docket the dismissal is one member's, so the opinion leads.
  assert.equal(
    watchedFromFeed(
      "scd",
      "2:18-mn-02873",
      [
        "2:18-mn-02873 In Re Aqueous Film-Forming Foams",
        245563,
        7,
        "Order Dismissing Case",
        "Mon, 21 Dec 2026 18:28:15 GMT",
      ],
      [
        "2:18-mn-02873 In Re Aqueous Film-Forming Foams",
        245563,
        7,
        "Opinion and Order",
        "Mon, 21 Dec 2026 18:28:15 GMT",
      ],
    )?.status,
    "The court explained a decision in writing.",
  );
});

// Probe names, not in the feeds: none of these reopens the whole case.
void test("only undoing the whole case's ending reads as reopening it", () => {
  const REOPENED = reopeningStep("The court reopened the case.");
  const PART_BACK = majorStep("The court brought part of the case back.");
  for (const [name, expected] of [
    [
      "Order Vacating Judgment and Dismissing Case",
      closingStep("The court ended the case."),
    ],
    [
      "Order Vacating Hearing on Motion to Dismiss",
      minorStep("The court issued an order."),
    ],
    ["Order Vacating Order of Dismissal as to Defendant Smith", PART_BACK],
    ["Order Vacating Dismissal of Party", PART_BACK],
    ["Order Granting in Part Motion to Vacate Judgment", PART_BACK],
    ["Order Vacating Order Dismissing Case", REOPENED],
    ["Order Terminating Case", closingStep("The court ended the case.")],
    [
      "Order Terminating Case Management Conference",
      minorStep("The court issued an order."),
    ],
    [
      "Order on Motion to Vacate Order of Dismissal",
      majorStep("The judge decided whether to change an earlier decision."),
    ],
    [
      "Order on Motion to Set Aside Judgment",
      majorStep("The judge decided whether to change an earlier decision."),
    ],
  ] as const)
    assert.deepEqual(classifyEntryType(name), expected, name);

  const oneParty = inCase("1:26-cv-02101", "Shao v. Doe");
  for (const name of [
    "Order Granting Motion to Vacate Judgment",
    "Order Vacating Order of Dismissal",
  ])
    assert.deepEqual(classifyEntryType(name, oneParty), REOPENED, name);

  const grouped = inCase("2:18-mn-02873", "In Re Aqueous Film-Forming Foams");
  assert.deepEqual(
    classifyEntryType("Order Vacating Order of Dismissal", grouped),
    minorStep("One of the cases grouped here was reopened."),
  );
  const severalDefendants = inCase("3:24-cr-02434", "USA v. Hurtado", [3]);
  for (const name of [
    "Order Vacating Judgment",
    "Order Granting Motion to Vacate Judgment",
  ])
    assert.deepEqual(
      classifyEntryType(name, severalDefendants),
      majorStep("The court reopened one person's part of the case."),
      name,
    );

  const data = watchedFromFeed("scd", "2:18-mn-02873", [
    "2:18-mn-02873 In Re Aqueous Film-Forming Foams",
    245563,
    9,
    "Order Vacating Order of Dismissal",
    "Mon, 21 Dec 2026 18:28:15 GMT",
  ]);
  assert.equal(data?.status, undefined);
  assert.doesNotMatch(data?.fullText ?? "", /reopened the case/);
});

void test("a voluntary dismissal that does not say whose claims reads as partial when the case has several parties", () => {
  const DROPPED = closingStep("The side that sued dropped the case.");
  const PART = majorStep("Some claims or parties were dropped from the case.");
  for (const [caseNumber, caption, name, expected] of [
    [
      "1:26-cv-02555",
      "Shao v. The Corporations, Partnerships, and Unincorporated Associations Identified on Schedule A",
      "Notice of Voluntary Dismissal",
      PART,
    ],
    [
      "2:26-cv-00554",
      "Southern Natural Gas Company, L.L.C. v. 2.191 Acres in Dallas County, Alabama et al",
      "Notice of Voluntary Dismissal",
      PART,
    ],
    [
      "2:26-cv-00554",
      "Southern Natural Gas Company, L.L.C. v. 2.191 Acres in Dallas County, Alabama et al",
      "Stipulation of Dismissal",
      PART,
    ],
    [
      "2:26-cv-00554",
      "Southern Natural Gas Company, L.L.C. v. 2.191 Acres in Dallas County, Alabama et al",
      "Notice of Voluntary Dismissal - Entire Case/Action",
      DROPPED,
    ],
    [
      "1:26-cv-14385",
      "Strike 3 Holdings, LLC v. Doe",
      "Notice of Voluntary Dismissal",
      DROPPED,
    ],
    [
      "25-4166",
      "Uyte, et al v. Mammoth Hockey",
      "Case termination for opinion",
      closingStep("The court ended the case."),
    ],
  ] as const)
    assert.deepEqual(
      classifyEntryType(name, inCase(caseNumber, caption)),
      expected,
      `${caption}: ${name}`,
    );
});

void test("the court's own remand and reopening are major steps", () => {
  const REOPENED = reopeningStep("The court reopened the case.");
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
      closingStep("The court ended the case."),
    ],
    [
      "Order Granting Motion to Withdraw as Attorney and Dismissing Case",
      closingStep("The court ended the case."),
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

void test("a case's context never makes a step more significant or turns it into noise, so storage can go by the name", async () => {
  const RANK = { major: 0, minor: 1, noise: 2 };
  const names = [
    ...(
      await Promise.all(
        [dcd, nysd, cadc].map(
          async (court) =>
            parseCourtFeed(await fixture(court.code), court).items,
        ),
      )
    )
      .flat()
      .map((item) => item.entryType),
    "Judgment",
    "Order Dismissing Case",
    "Notice of Voluntary Dismissal",
    "Stipulation of Dismissal",
    "Notice of Voluntary Dismissal (Party/Case)",
    "Order Dismissing/Closing Case or Party",
    "Dismissal of Party",
  ];
  const contexts = [
    inCase("2:18-mn-02873", "In Re AFFF"),
    inCase("3:24-cr-00383", "USA v. Dumitru et al"),
    inCase("1:26-cv-02555", "Shao v. Schedule A"),
    inCase("25-4166", "Uyte, et al v. Mammoth Hockey"),
  ];
  for (const name of names)
    for (const context of contexts) {
      const alone = classifyEntryType(name).significance;
      const inContext = classifyEntryType(name, context).significance;
      assert.ok(RANK[inContext] >= RANK[alone], name);
      assert.equal(inContext === "noise", alone === "noise", name);
    }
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

void test("a court's case-type codes before the caption are dropped from the title", () => {
  assert.equal(
    readableCaption("(HC) Abonjua v. Chestnut"),
    "Abonjua v. Chestnut",
  );
  assert.equal(
    readableCaption("(SS)(PS) Taghzout v. Commissioner of Social Security"),
    "Taghzout v. Commissioner of Social Security",
  );
  assert.equal(
    readableCaption("(HC) (DP) Stanley v. Calderon"),
    "Stanley v. Calderon",
  );
  assert.equal(
    readableCaption("(BK) In Re: Bula Developments, Inc"),
    "In Re: Bula Developments, Inc",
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
  defendant: null,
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

void test("a watched case carries its steps as data, with a plain card description", () => {
  const data = buildWatchedCase(dcd, "1:26-cv-02101", notices);
  assert.deepEqual(data?.timeline, [
    {
      date: "2026-12-20",
      plain: "The two sides told the judge where the case stands.",
      rawType: "Status Report",
      significance: "minor",
      documentUrl: null,
      caseEffect: null,
    },
    {
      date: "2026-12-10",
      plain:
        "The judge decided whether to pause the challenged action while the case goes on.",
      rawType: "Order on Motion for Preliminary Injunction; Scheduling Order",
      significance: "major",
      documentUrl: "https://ecf.dcd.uscourts.gov/doc1/9",
      caseEffect: null,
    },
    {
      date: "2026-12-03",
      plain:
        "The court recorded a step on a request to pause the challenged action.",
      rawType: "Preliminary Injunction",
      significance: "major",
      documentUrl: "https://ecf.dcd.uscourts.gov/doc1/3",
      caseEffect: null,
    },
    {
      date: "2026-12-01",
      plain: "Someone filed the lawsuit.",
      rawType: "Complaint",
      significance: "major",
      documentUrl: "https://ecf.dcd.uscourts.gov/doc1/1",
      caseEffect: null,
    },
  ]);
  assert.equal(
    data?.description,
    "Latest: The judge decided whether to pause the challenged action while the case goes on.",
  );
});

void test("only the registry's ending and reopening steps change whether a case is open", () => {
  const effect = (entryType: string) =>
    buildWatchedCase(dcd, "1:26-cv-02101", [
      {
        ...notice("20", entryType, "2026-12-20T15:00:00Z"),
        caption: "Doe v. Roe",
      },
    ])?.timeline?.[0]?.caseEffect;
  assert.equal(effect("Order of Dismissal"), "closes");
  assert.equal(effect("Voluntary Dismissal"), "closes");
  assert.equal(effect("Judgment"), "closes");
  assert.equal(effect("Order Reopening Case"), "reopens");
  assert.equal(effect("Judgment Vacated"), "reopens");
  assert.equal(effect("Administrative Closing Order"), null);
  assert.equal(effect("Reopen Case"), null);
  assert.equal(effect("Order on Motion to Dismiss"), null);
  assert.equal(effect("Notice of Appeal"), null);
});

void test("a step the case's context reads as partial is stored as partial and never closes the case", () => {
  const newestStep = (
    court: ReturnType<typeof federalCourt> & object,
    caseNumber: string,
    caption: string,
    entryType: string,
    defendants: (number | null)[] = [null],
  ) => {
    const data = buildWatchedCase(
      court,
      caseNumber,
      defendants.map((defendant, index) => ({
        ...notice(`${index}`, entryType, "2026-12-20T15:00:00Z"),
        courtCode: court.code,
        caseNumber,
        caption,
        docketUrl: docket(court.code, 1),
        defendant,
      })),
    );
    return { status: data?.status, step: data?.timeline?.[0] };
  };
  for (const [label, { status, step }, plain] of [
    [
      "MDL member dismissal",
      newestStep(
        federalCourt("scd")!,
        "2:18-mn-02873",
        "In Re Aqueous Film-Forming Foams Products Liability Litigation MDL 2873",
        "Order of Dismissal",
      ),
      "One of the cases grouped here was dismissed.",
    ],
    [
      "judgment for one of several defendants",
      newestStep(
        federalCourt("akd")!,
        "3:26-cr-00106",
        "USA v. Holmes",
        "Judgment",
        [1, 2],
      ),
      "The court sentenced or decided one person's part of the case.",
    ],
    [
      "unspecified voluntary dismissal in an et al case",
      newestStep(
        dcd,
        "1:26-cv-02101",
        "WISHNICK et al v. U.S. DEPARTMENT OF COMMERCE et al",
        "Notice of Voluntary Dismissal",
      ),
      "Some claims or parties were dropped from the case.",
    ],
  ] as const) {
    assert.equal(step?.plain, plain, label);
    assert.equal(step?.caseEffect, null, label);
    if (step?.significance === "major") assert.equal(status, plain, label);
  }
  assert.equal(
    newestStep(
      dcd,
      "1:26-cv-02101",
      "WISHNICK et al v. U.S. DEPARTMENT OF COMMERCE et al",
      "Notice of Voluntary Dismissal - Entire Case/Action",
    ).step?.caseEffect,
    "closes",
  );
});

void test("a judgment that read as final becomes one person's part when a second defendant's docket appears", () => {
  const akd = federalCourt("akd")!;
  const holmes = (
    guid: string,
    entryType: string,
    docketId: number,
    defendant: number,
  ) => ({
    ...notice(guid, entryType, "2026-12-20T15:00:00Z"),
    courtCode: "akd",
    caseNumber: "3:26-cr-00106",
    caption: "USA v. Holmes",
    docketUrl: docket("akd", docketId),
    defendant,
  });
  const judgment = holmes("1", "Judgment", 80425, 1);
  const alone = buildWatchedCase(akd, "3:26-cr-00106", [judgment]);
  assert.equal(
    alone?.timeline?.[0]?.plain,
    "The court gave its final decision.",
  );
  assert.equal(alone?.timeline?.[0]?.caseEffect, "closes");

  const joined = buildWatchedCase(akd, "3:26-cr-00106", [
    judgment,
    {
      ...holmes("2", "Indictment", 80532, 2),
      publishedAt: new Date("2026-12-19T15:00:00Z"),
    },
  ]);
  const step = joined?.timeline?.find((entry) => entry.rawType === "Judgment");
  assert.equal(
    step?.plain,
    "The court sentenced or decided one person's part of the case.",
  );
  assert.equal(step?.caseEffect, null);
});

void test("a case with no major step describes itself by its newest step", () => {
  const data = buildWatchedCase(dcd, "1:26-cv-02101", [
    notice("12", "Status Report", "2026-12-20T15:00:00Z"),
  ]);
  assert.equal(
    data?.description,
    "Latest: The two sides told the judge where the case stands.",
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
