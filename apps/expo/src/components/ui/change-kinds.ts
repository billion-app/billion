import type { BillBriefData } from "./BillBrief";
import type { StringKey } from "~/i18n/strings";

/** The mechanical verb for a provision, in the reader's language. */
export const CHANGE_KINDS: Record<
  BillBriefData["changes"][number]["kind"],
  { label: StringKey }
> = {
  creates: { label: "readerUi.creates" },
  repeals: { label: "readerUi.repeals" },
  expands: { label: "readerUi.expands" },
  restricts: { label: "readerUi.restricts" },
  requires: { label: "readerUi.requires" },
  waives: { label: "readerUi.waives" },
  funds: { label: "readerUi.funds" },
  transfers: { label: "readerUi.transfers" },
};

/**
 * Which way something flows for a group. The colour is a second signal; the
 * words and the drawn mark always accompany it.
 */
export const DIRECTIONS: Record<
  BillBriefData["affected"][number]["direction"],
  { label: StringKey; color: string }
> = {
  gains: { label: "readerUi.effectGains", color: "#8FD65A" },
  loses: { label: "readerUi.effectLoses", color: "#FF9575" },
  mixed: { label: "readerUi.effectMixed", color: "#F49AC1" },
  unclear: { label: "readerUi.effectUnclear", color: "#F4C95D" },
};
