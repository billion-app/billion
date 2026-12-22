import { loadRepoEnv } from "@acme/env/load";

loadRepoEnv();
await import("./court-news-leads.js");
