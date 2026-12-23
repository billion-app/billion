import { load } from "cheerio";

import { classifyChamberDecision } from "@acme/validators";

import type { FloorPassage } from "./types";
import { flattenLogText, parseMeasure } from "./types";

const isoDay = (compact: string | undefined): string | undefined =>
  compact && /^\d{8}/.test(compact)
    ? `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`
    : undefined;

export function parseHouseFloor(
  xml: string,
  sourceUrl: string,
): FloorPassage[] {
  const $ = load(xml, { xmlMode: true });
  const legislativeDay = isoDay($("legislative_day").attr("date"));
  const congress = Number($("legislative_congress").attr("congress"));
  if (!legislativeDay || !Number.isInteger(congress)) {
    throw new Error(`${sourceUrl}: not a House floor proceedings document`);
  }

  const passages: FloorPassage[] = [];
  $("floor_action").each((_, element) => {
    const action = $(element);
    const actionText = flattenLogText(action.find("action_description").text());
    const decision = classifyChamberDecision(actionText, "House");
    if (!decision) return;
    const actionDate =
      isoDay(action.find("action_time").attr("for-search")) ?? legislativeDay;
    action.find("action_item").each((_, item) => {
      const measure = parseMeasure($(item).text(), congress);
      if (!measure) return;
      passages.push({
        measure,
        chamber: "House",
        legislativeDay,
        actionDate,
        actionText,
        decision,
        sourceUrl,
      });
    });
  });
  return passages;
}
