import type { Scraper } from "./utils/types.js";
import { caElectionLogistics } from "./scrapers/ca-election-logistics.js";
import { caElectionPolling } from "./scrapers/ca-election-polling.js";
import { caOfficialGuide } from "./scrapers/ca-official-guide.js";
import { caRegionalMeasures } from "./scrapers/ca-regional-measures.js";
import { caSosStatements } from "./scrapers/ca-sos-statements.js";
import { candidateResearch } from "./scrapers/candidate-research.js";
import { congressFloor } from "./scrapers/congress-floor.js";
import { congress } from "./scrapers/congress.js";
import { ecourtRecords } from "./scrapers/ecourt-records.js";
import { federalCourts } from "./scrapers/federal-courts.js";
import { federalregister } from "./scrapers/federalregister.js";
import {
  legistarScraper,
  santaClaraLegistarScraper,
} from "./scrapers/legistar.js";
import { openStates } from "./scrapers/open-states.js";
import { santaCruzLocations } from "./scrapers/santa-cruz-locations.js";
import { sccCvig } from "./scrapers/scc-cvig.js";
import { scotus } from "./scrapers/scotus.js";
import { whitehouse } from "./scrapers/whitehouse.js";

export const scrapers: readonly Scraper[] = [
  // Ahead of federalregister: it publishes the same documents days earlier, and
  // the Federal Register run skips whatever this one has already stored. In an
  // `all` run the order decides which source owns the row.
  whitehouse,
  federalregister,
  legistarScraper,
  santaClaraLegistarScraper,
  congress,
  congressFloor,
  scotus,
  ecourtRecords,
  federalCourts,
  openStates,
  sccCvig,
  caSosStatements,
  candidateResearch,
  caOfficialGuide,
  caRegionalMeasures,
  caElectionLogistics,
  caElectionPolling,
  santaCruzLocations,
];
