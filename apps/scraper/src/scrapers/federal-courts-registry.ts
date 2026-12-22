export type CourtFeedKind = "cmecf-district" | "cmecf-appellate";

export interface FederalCourt {
  /** The court's CM/ECF host code, as in `ecf.dcd.uscourts.gov`. */
  code: string;
  name: string;
  kind: "district" | "circuit";
  feed: CourtFeedKind;
}

/**
 * How each CM/ECF feed format is addressed and how its item titles read. Both
 * formats are RSS 2.0 with the same item fields, so one parser serves them and
 * takes what differs from here.
 */
export const COURT_FEEDS: Record<
  CourtFeedKind,
  {
    url: (code: string) => string;
    /**
     * Names the docket number `caseNumber`, a criminal defendant's number
     * `defendant`, and the caption `caption` when the title has them.
     */
    title: RegExp;
  }
> = {
  "cmecf-district": {
    url: (code) => `https://ecf.${code}.uscourts.gov/cgi-bin/rss_outside.pl`,
    // "1:26-cr-00945-3 USA v. Flake": the docket number ends before the
    // defendant number or the judge initials some courts append.
    title:
      /^(?<caseNumber>[0-9A-Z]:\d{2}-[a-z]{2,4}-\d{3,6})(?!\d)(?:-(?<defendant>\d{1,4})(?!\S))?\S*(?:\s+(?<caption>.+))?$/,
  },
  "cmecf-appellate": {
    url: (code) =>
      `https://ecf.${code}.uscourts.gov/n/beam/servlet/TransportRoom?servlet=RSSGenerator`,
    title: /^(?<caseNumber>\d{2}-\d{1,6})(?:\s+(?<caption>.+))?$/,
  },
};

const district = (code: string, place: string): FederalCourt => ({
  code,
  name: `U.S. District Court for the ${place}`,
  kind: "district",
  feed: "cmecf-district",
});

const circuit = (code: string, name: string): FederalCourt => ({
  code,
  name: `U.S. Court of Appeals for the ${name}`,
  kind: "circuit",
  feed: "cmecf-appellate",
});

/**
 * Every federal court whose public feed answered a probe on Dec 21, 2026, in
 * the order a bounded run reads them: the courts where lawsuits against the
 * federal government concentrate come first.
 *
 * Left out because the court publishes no feed: the districts alnd, flnd, gand,
 * gasd, kyed, mdd, msnd, ndd, nyed, nywd, oked, oknd, pamd, vaed and wvsd
 * (empty response) and the circuits ca1, ca3, ca5, ca7, ca8 and ca9 ("not
 * configured for feed"). The Second Circuit (ca2) is configured and listed
 * nothing at the hour of the probe.
 */
export const FEDERAL_COURTS: readonly FederalCourt[] = [
  district("dcd", "District of Columbia"),
  circuit("cadc", "D.C. Circuit"),
  district("cand", "Northern District of California"),
  district("nysd", "Southern District of New York"),
  district("mad", "District of Massachusetts"),
  district("wawd", "Western District of Washington"),
  district("rid", "District of Rhode Island"),
  circuit("ca2", "Second Circuit"),
  circuit("ca4", "Fourth Circuit"),
  circuit("cafc", "Federal Circuit"),
  circuit("ca6", "Sixth Circuit"),
  circuit("ca10", "Tenth Circuit"),
  circuit("ca11", "Eleventh Circuit"),
  district("cacd", "Central District of California"),
  district("ilnd", "Northern District of Illinois"),
  district("txnd", "Northern District of Texas"),
  district("txsd", "Southern District of Texas"),
  district("ord", "District of Oregon"),
  district("mnd", "District of Minnesota"),
  district("njd", "District of New Jersey"),
  district("nhd", "District of New Hampshire"),
  district("akd", "District of Alaska"),
  district("almd", "Middle District of Alabama"),
  district("alsd", "Southern District of Alabama"),
  district("ared", "Eastern District of Arkansas"),
  district("arwd", "Western District of Arkansas"),
  district("azd", "District of Arizona"),
  district("caed", "Eastern District of California"),
  district("casd", "Southern District of California"),
  district("cod", "District of Colorado"),
  district("ctd", "District of Connecticut"),
  district("ded", "District of Delaware"),
  district("flmd", "Middle District of Florida"),
  district("flsd", "Southern District of Florida"),
  district("gamd", "Middle District of Georgia"),
  district("gud", "District of Guam"),
  district("hid", "District of Hawaii"),
  district("iand", "Northern District of Iowa"),
  district("iasd", "Southern District of Iowa"),
  district("idd", "District of Idaho"),
  district("ilcd", "Central District of Illinois"),
  district("ilsd", "Southern District of Illinois"),
  district("innd", "Northern District of Indiana"),
  district("insd", "Southern District of Indiana"),
  district("ksd", "District of Kansas"),
  district("kywd", "Western District of Kentucky"),
  district("laed", "Eastern District of Louisiana"),
  district("lamd", "Middle District of Louisiana"),
  district("lawd", "Western District of Louisiana"),
  district("med", "District of Maine"),
  district("mied", "Eastern District of Michigan"),
  district("miwd", "Western District of Michigan"),
  district("moed", "Eastern District of Missouri"),
  district("mowd", "Western District of Missouri"),
  district("mssd", "Southern District of Mississippi"),
  district("mtd", "District of Montana"),
  district("nced", "Eastern District of North Carolina"),
  district("ncmd", "Middle District of North Carolina"),
  district("ncwd", "Western District of North Carolina"),
  district("ned", "District of Nebraska"),
  district("nmd", "District of New Mexico"),
  district("nmid", "District of the Northern Mariana Islands"),
  district("nvd", "District of Nevada"),
  district("nynd", "Northern District of New York"),
  district("ohnd", "Northern District of Ohio"),
  district("ohsd", "Southern District of Ohio"),
  district("okwd", "Western District of Oklahoma"),
  district("paed", "Eastern District of Pennsylvania"),
  district("pawd", "Western District of Pennsylvania"),
  district("prd", "District of Puerto Rico"),
  district("scd", "District of South Carolina"),
  district("sdd", "District of South Dakota"),
  district("tned", "Eastern District of Tennessee"),
  district("tnmd", "Middle District of Tennessee"),
  district("tnwd", "Western District of Tennessee"),
  district("txed", "Eastern District of Texas"),
  district("txwd", "Western District of Texas"),
  district("utd", "District of Utah"),
  district("vawd", "Western District of Virginia"),
  district("vid", "District of the Virgin Islands"),
  district("vtd", "District of Vermont"),
  district("waed", "Eastern District of Washington"),
  district("wied", "Eastern District of Wisconsin"),
  district("wiwd", "Western District of Wisconsin"),
  district("wvnd", "Northern District of West Virginia"),
  district("wyd", "District of Wyoming"),
];

const COURTS_BY_CODE = new Map(
  FEDERAL_COURTS.map((court) => [court.code, court]),
);

export function federalCourt(code: string): FederalCourt | undefined {
  return COURTS_BY_CODE.get(code);
}

/** The docket number as the feed for this court writes it, or undefined. */
export function normalizeCaseNumber(
  court: FederalCourt,
  value: string,
): string | undefined {
  const caseNumber = COURT_FEEDS[court.feed].title.exec(value.trim())?.groups
    ?.caseNumber;
  if (!caseNumber || court.feed !== "cmecf-district") return caseNumber;
  // District feeds write the sequence in at least five digits, and people
  // often drop the zeros: "1:26-cv-2101" is "1:26-cv-02101".
  return caseNumber.replace(/\d+$/, (sequence) => sequence.padStart(5, "0"));
}
