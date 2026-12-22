import type { ScraperEnvContract } from "@acme/env";

import { caElectionLogisticsConfig } from "./scrapers/ca-election-logistics.config.js";
import { caElectionPollingConfig } from "./scrapers/ca-election-polling.config.js";
import { caOfficialGuideConfig } from "./scrapers/ca-official-guide.config.js";
import { caRegionalMeasuresConfig } from "./scrapers/ca-regional-measures.config.js";
import { caSosStatementsConfig } from "./scrapers/ca-sos-statements.config.js";
import { candidateResearchConfig } from "./scrapers/candidate-research.config.js";
import { congressFloorConfig } from "./scrapers/congress-floor.config.js";
import { congressConfig } from "./scrapers/congress.config.js";
import { ecourtRecordsConfig } from "./scrapers/ecourt-records.config.js";
import { federalCourtsConfig } from "./scrapers/federal-courts.config.js";
import { federalregisterConfig } from "./scrapers/federalregister.config.js";
import {
  legistarConfig,
  santaClaraLegistarConfig,
} from "./scrapers/legistar.config.js";
import { santaCruzLocationsConfig } from "./scrapers/santa-cruz-locations.config.js";
import { sccCvigConfig } from "./scrapers/scc-cvig.config.js";
import { scotusConfig } from "./scrapers/scotus.config.js";
import { whitehouseConfig } from "./scrapers/whitehouse.config.js";

export const scraperContracts: readonly ScraperEnvContract[] = [
  whitehouseConfig,
  federalregisterConfig,
  legistarConfig,
  santaClaraLegistarConfig,
  congressConfig,
  congressFloorConfig,
  scotusConfig,
  ecourtRecordsConfig,
  federalCourtsConfig,
  sccCvigConfig,
  caSosStatementsConfig,
  candidateResearchConfig,
  caOfficialGuideConfig,
  caRegionalMeasuresConfig,
  caElectionLogisticsConfig,
  caElectionPollingConfig,
  santaCruzLocationsConfig,
];
