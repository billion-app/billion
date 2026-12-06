import { loadRepoEnv } from "@acme/env/load";

loadRepoEnv();
await import("./bill-text/cli.js");
