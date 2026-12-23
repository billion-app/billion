import { load } from "cheerio";

import { classifyChamberDecision } from "@acme/validators";

import type { FloorPassage } from "./types";
import { flattenLogText, parseMeasure } from "./types";

export function parseSenateFloor(
  xml: string,
  sourceUrl: string,
): FloorPassage[] {
  const $ = load(xml, { xmlMode: true });
  const root = $("daily_senate_floor_activity");
  const legislativeDay = root.children("date_iso_8601").text().trim();
  const congress = Number(root.children("congress").text());
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(legislativeDay) ||
    !Number.isInteger(congress)
  ) {
    throw new Error(`${sourceUrl}: not a Senate floor activity document`);
  }

  const passages: FloorPassage[] = [];
  $("document").each((_, element) => {
    const document = $(element);
    const measure = parseMeasure(document.children("docnum").text(), congress);
    if (!measure) return;
    document.children("document_status_text").each((_, status) => {
      const actionText = flattenLogText($(status).text());
      const decision = classifyChamberDecision(actionText, "Senate");
      if (!decision) return;
      passages.push({
        measure,
        chamber: "Senate",
        legislativeDay,
        actionDate: legislativeDay,
        actionText,
        decision,
        sourceUrl,
      });
    });
  });
  return passages;
}
