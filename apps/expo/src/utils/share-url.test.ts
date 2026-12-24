import assert from "node:assert/strict";
import test from "node:test";

import { shareHost, taggedShareUrl } from "./share-url";

const BASE = "https://billion-news.app/";

void test("a debate share opens its web page, tagged like every share", () => {
  assert.equal(
    taggedShareUrl(BASE, { kind: "debate", id: "abc" }, "debate", "es"),
    "https://billion-news.app/d/abc?lang=es&utm_source=app&utm_medium=share&utm_campaign=debate",
  );
});

void test("records keep their existing /b/ address", () => {
  assert.equal(
    taggedShareUrl(BASE, { kind: "record", id: "r 1" }, "article_header"),
    "https://billion-news.app/b/r%201?lang=en&utm_source=app&utm_medium=share&utm_campaign=article_header",
  );
});

void test("the puzzle share opens the playable page", () => {
  assert.equal(
    taggedShareUrl(BASE, { kind: "puzzle" }, "puzzle"),
    "https://billion-news.app/puzzle?lang=en&utm_source=app&utm_medium=share&utm_campaign=puzzle",
  );
});

void test("a card prints the bare host", () => {
  assert.equal(shareHost("https://billion-news.app"), "billion-news.app");
  assert.equal(shareHost("http://192.168.1.5:3000/x"), "192.168.1.5:3000");
});

void test("a challenge keeps the debate's path and names the argument", () => {
  assert.equal(
    taggedShareUrl(
      BASE,
      { kind: "challenge", debateId: "d1", postId: "p1", from: "Alex M." },
      "challenge",
    ),
    "https://billion-news.app/d/d1?lang=en&utm_source=app&utm_medium=share&utm_campaign=challenge&post=p1&from=Alex%20M.",
  );
});
