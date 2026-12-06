import { sql } from "@acme/db";
import { Bill } from "@acme/db/schema";

/** A headline written for an older version of the source is not served. */
export const CURRENT_BILL_HEADLINE = sql<
  string | null
>`case when ${Bill.headlineContentHash} = ${Bill.contentHash} then ${Bill.headline} end`;
