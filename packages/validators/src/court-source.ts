/**
 * What a stored court record's text is, which decides what may be written
 * from it. An explanation needs the court's own words to stand on.
 */
export const COURT_SOURCE_KINDS = {
  /** Text the court published: an opinion, an order, a docket with its entries. */
  document: { explainable: true },
  /**
   * Filing notices from a court's RSS feed. They name what was filed and never
   * what it says, so a brief, lens or picture would be invented from a caption.
   */
  docket_feed: { explainable: false },
} as const satisfies Record<string, { explainable: boolean }>;

export type CourtSourceKind = keyof typeof COURT_SOURCE_KINDS;

export const COURT_SOURCE_KIND_NAMES = Object.keys(COURT_SOURCE_KINDS) as [
  CourtSourceKind,
  ...CourtSourceKind[],
];

export const EXPLAINABLE_COURT_SOURCE_KINDS = COURT_SOURCE_KIND_NAMES.filter(
  (kind) => COURT_SOURCE_KINDS[kind].explainable,
);
