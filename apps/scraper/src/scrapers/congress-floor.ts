import type { Scraper } from "../utils/types.js";
import { runFloorWatch } from "../floor/index.js";
import { congressFloorConfig } from "./congress-floor.config.js";
import { refreshCongressBill } from "./congress.js";

export const congressFloor: Scraper = {
  ...congressFloorConfig,
  scrape: (options) =>
    runFloorWatch(
      {
        chambers: options?.floor?.chamber ? [options.floor.chamber] : undefined,
        day: options?.floor?.day,
        dry: options?.floor?.dry,
        measures: options?.targets,
        maxMeasures:
          (options?.maxItems ?? Number(process.env.CONGRESS_FLOOR_MAX_ITEMS)) ||
          undefined,
      },
      { refreshBill: refreshCongressBill },
    ),
};
