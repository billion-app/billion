import { loadRepoEnv } from "@acme/env/load";

loadRepoEnv();
await import("./court-watch-scout.js");
