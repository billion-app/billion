import { loadRepoEnv } from "@acme/env/load";

loadRepoEnv();
await import("./bill-news-scout.js");
