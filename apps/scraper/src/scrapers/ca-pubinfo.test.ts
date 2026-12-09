import assert from "node:assert/strict";
import test from "node:test";
import { strToU8, zipSync } from "fflate";

import {
  camlToText,
  caVersionIdFromUrl,
  readDailyExport,
} from "./ca-pubinfo.js";

const CAML = `<?xml version="1.0" encoding="UTF-8"?><caml:MeasureDoc xmlns:caml="http://lc.ca.gov/legalservices/schemas/caml.1#">
<caml:Description><caml:Id>20270AB__000199INT</caml:Id><caml:AuthorText>Introduced by Assembly Member Bauer-Kahan</caml:AuthorText><caml:Title>An act to amend Section 22757.10 of the Business and Professions Code.</caml:Title><caml:DigestText><xhtml:p>This bill would recast the TFAIA as the ASSURE Act.</xhtml:p></caml:DigestText></caml:Description>
<caml:Bill><xhtml:p>(a) A large frontier developer shall notify the office at least 30 days before training.</xhtml:p><xhtml:p>(b) Penalties up to one million dollars (&#36;1,000,000) &amp; more.</xhtml:p></caml:Bill>
</caml:MeasureDoc>`;

test("Open States leginfo PDF links yield the pubinfo version id", () => {
  assert.equal(
    caVersionIdFromUrl(
      "https://leginfo.legislature.ca.gov/faces/billPdf.xhtml?bill_id=202720280AB1&version=20270AB199INT",
    ),
    "20270AB199INT",
  );
  assert.equal(
    caVersionIdFromUrl(
      "http://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202720280AB1",
    ),
    undefined,
  );
  assert.equal(
    caVersionIdFromUrl("https://example.com/x?version=20270AB199INT"),
    undefined,
  );
});

test("CAML flattens to title, digest and bill text without bookkeeping", () => {
  const text = camlToText(CAML);
  assert.equal(
    text,
    "An act to amend Section 22757.10 of the Business and Professions Code.\n\nLEGISLATIVE COUNSEL'S DIGEST\nThis bill would recast the TFAIA as the ASSURE Act.\n\n(a) A large frontier developer shall notify the office at least 30 days before training.\n(b) Penalties up to one million dollars ($1,000,000) & more.",
  );
  assert.doesNotMatch(text, /Bauer-Kahan|20270AB/);
});

test("a daily export maps each version row to its lob file", () => {
  const table = [
    "`20270AB199INT`\t`202720280AB1`\t99\t2026-12-07 00:00:00\t`Introduced`\tBILL_VERSION_TBL_11.lob\t`Y`",
    "`20270SB2799INT`\t`202720280SB27`\t99\t2026-12-07 00:00:00\t`Introduced`\tBILL_VERSION_TBL_78.lob\t`Y`",
  ].join("\n");
  const zip = zipSync({
    "BILL_VERSION_TBL.dat": strToU8(table),
    "BILL_VERSION_TBL_11.lob": strToU8(CAML),
    "BILL_MOTION_TBL.dat": strToU8("ignored"),
  });

  const versions = readDailyExport(zip);

  assert.equal(versions.size, 1);
  assert.equal(versions.get("20270AB199INT"), CAML);
});
