import type { BillProgress } from "./bill-progress";
import { lowerHouseIsAssembly } from "./bill-progress";

export const STAGE_BUCKETS = [
  "early",
  "committee",
  "oneChamber",
  "both",
  "decided",
] as const;

export type StageBucket = (typeof STAGE_BUCKETS)[number];

/**
 * The word-list entry naming a chart row. The two chamber rows name the lower
 * house the way the bills on the chart do, or both ways when they differ.
 */
export function stageBucketKey(
  bucket: StageBucket,
  bills: readonly { jurisdiction?: string | null }[],
) {
  const key = `homeVisual.bucket.${bucket}` as const;
  if (bucket !== "oneChamber" && bucket !== "both") return key;
  const assembly = bills.filter((bill) =>
    lowerHouseIsAssembly(bill.jurisdiction),
  ).length;
  if (assembly === 0) return `homeVisual.bucket.${bucket}` as const;
  return assembly === bills.length
    ? (`homeVisual.bucket.${bucket}.assembly` as const)
    : (`homeVisual.bucket.${bucket}.mixed` as const);
}

/**
 * The furthest point a bill's status establishes. Passage by one chamber counts
 * even when the label never mentioned committee.
 */
export function stageBucket({ reached }: BillProgress): StageBucket {
  if (reached.includes("executive")) return "decided";
  const chambers = reached.filter((id) => id === "house" || id === "senate");
  if (chambers.length === 2) return "both";
  if (chambers.length === 1) return "oneChamber";
  return reached.includes("committee") ? "committee" : "early";
}
