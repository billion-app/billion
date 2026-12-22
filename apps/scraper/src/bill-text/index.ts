/**
 * The public surface of the bill-text module. Code outside this directory
 * imports from here only; `bill-text-guard.test.ts` fails on any other path.
 */
export type * from "./types";
export type { BillPlan, UnderstandDeps } from "./understand";
export type { StoredBill } from "./stored";
export type { RecordTarget, RecordTextPointer } from "./record";
export { parseFlatText } from "./parse";
export { fetchBillSource } from "./fetch";
export { locateRecordTexts, restoreRecordTextPointer } from "./record";
export { resolveBillSource } from "./resolve";
export {
  billIdentity,
  loadBillSource,
  renderFullText,
  writeBillText,
} from "./store";
export { sourceForStoredBill } from "./stored";
export { DEFAULT_CALL_BUDGET } from "./plan";
export {
  createCallBudget,
  createDrizzleAnalysisCache,
  describeBillPlan,
  planBill,
  understandBill,
} from "./understand";
export {
  clip,
  composeWriterInput,
  findUnsupportedAbsenceClaims,
  groundingFor,
  isQuoteGrounded,
  locateQuote,
  normalizeForQuoteMatch,
} from "./evidence";
