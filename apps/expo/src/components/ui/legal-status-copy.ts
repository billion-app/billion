import type { BriefLegalStatus } from "@acme/validators";

import type { StringKey } from "~/i18n/strings";

interface LegalStatusCopy {
  /** Short pill beside "The short version". */
  badge: StringKey;
  /** Pill under the overview headline. */
  standing: StringKey;
  /** Heading above the situation before the measure. */
  before: StringKey;
  /** Heading above what the measure changes. */
  after: StringKey;
  /** Note under that heading. */
  changeNote: StringKey;
  changeMap: StringKey;
  metricBefore: StringKey;
}

export const LEGAL_STATUS_COPY: Record<BriefLegalStatus, LegalStatusCopy> = {
  proposed: {
    badge: "readerUi.proposal",
    standing: "readerUi.proposedNotLaw",
    before: "readerUi.currentSituation",
    after: "readerUi.ifPasses",
    changeNote: "readerUi.proposedChange",
    changeMap: "readerUi.proposedChangeMap",
    metricBefore: "readerUi.metricToday",
  },
  adopted: {
    badge: "readerUi.adopted",
    standing: "readerUi.adoptedNotLaw",
    before: "readerUi.beforeAdoption",
    after: "readerUi.whatItDoes",
    changeNote: "readerUi.adoptedChange",
    changeMap: "readerUi.adoptedChangeMap",
    metricBefore: "readerUi.metricBeforeAdoption",
  },
  enacted: {
    badge: "readerUi.law",
    standing: "readerUi.law",
    before: "readerUi.beforeLaw",
    after: "readerUi.underLaw",
    changeNote: "readerUi.enactedChange",
    changeMap: "readerUi.enactedChangeMap",
    metricBefore: "readerUi.metricBeforeLaw",
  },
};
