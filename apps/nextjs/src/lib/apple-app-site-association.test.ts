import assert from "node:assert/strict";
import test from "node:test";

import { appleAppSiteAssociation } from "./apple-app-site-association";

void test("no Team ID, no file", async () => {
  const response = appleAppSiteAssociation(undefined);
  assert.equal(response.status, 404);
  assert.equal(await response.text(), "Not Found");
});

void test("names the app for passkeys and for shared links as JSON", async () => {
  const response = appleAppSiteAssociation("ABCDE12345");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/json");
  assert.deepEqual(await response.json(), {
    applinks: {
      details: [
        {
          appIDs: ["ABCDE12345.app.billion-news.billion"],
          components: [{ "/": "/d/*" }, { "/": "/puzzle" }],
        },
      ],
    },
    webcredentials: { apps: ["ABCDE12345.app.billion-news.billion"] },
  });
});
