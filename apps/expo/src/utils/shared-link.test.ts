import assert from "node:assert/strict";
import test from "node:test";

import { parseSharedLink } from "./shared-link";

const ID = "e0f68328-7a41-44b6-ab78-954dd9bb5765";

void test("a shared debate page opens the debate, from either host", () => {
  for (const host of ["www.billion-news.app", "billion-news.app"])
    assert.deepEqual(
      parseSharedLink(
        `https://${host}/d/${ID}?lang=es&utm_source=app&utm_campaign=debate`,
      ),
      { kind: "debate", href: `/debate/${ID}`, sender: null },
    );
});

void test("the app's own links open a debate, a thread and the puzzle", () => {
  assert.equal(
    parseSharedLink(`billion://debate/${ID}`)?.href,
    `/debate/${ID}`,
  );
  assert.equal(
    parseSharedLink(`billion://debate/post/${ID}`)?.href,
    `/debate/post/${ID}`,
  );
  assert.equal(parseSharedLink("billion://puzzle")?.href, "/puzzle");
  assert.equal(
    parseSharedLink("https://www.billion-news.app/puzzle?lang=en")?.kind,
    "puzzle",
  );
});

void test("a sender is read only when it reads as a name", () => {
  const from = (value: string) =>
    parseSharedLink(`billion://debate/${ID}?from=${encodeURIComponent(value)}`)
      ?.sender;
  assert.equal(from("Maya"), "Maya");
  assert.equal(from("  José   Ñúñez "), "José Ñúñez");
  assert.equal(from("小明"), "小明");
  assert.equal(from("see http://evil.example"), null);
  assert.equal(from("x".repeat(31)), null);
  assert.equal(from(""), null);
});

void test("everything else is left to the router", () => {
  for (const url of [
    "billion://debate/inbox",
    "billion://article-detail?id=1",
    "https://www.billion-news.app/b/123",
    "https://www.billion-news.app/d/not-an-id",
    `https://evil.example/d/${ID}`,
    `http://www.billion-news.app/d/${ID}`,
    "exp+billion://expo-development-client/?url=http%3A%2F%2Flocalhost",
    "/debate/x",
  ])
    assert.equal(parseSharedLink(url), null, url);
});

void test("a challenge link opens the argument it names", () => {
  const post = "1b4e28ba-2fa1-41d2-883f-0016d3cca427";
  assert.deepEqual(
    parseSharedLink(
      `https://billion-news.app/d/${ID}?lang=en&post=${post}&from=Alex%20M.`,
    ),
    { kind: "debate", href: `/debate/post/${post}`, sender: "Alex M." },
  );
  assert.equal(
    parseSharedLink(`https://billion-news.app/d/${ID}?post=../inbox`)?.href,
    `/debate/${ID}`,
  );
});
