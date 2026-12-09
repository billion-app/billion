import type { AddressInfo } from "node:net";
import assert from "node:assert/strict";
import http from "node:http";
import { Readable } from "node:stream";
import test from "node:test";
import zlib from "node:zlib";

import type { FetchDeps, HopResponse, ResolvedAddress } from "./fetch-page";
import {
  extractText,
  fetchPage,
  isPublicAddress,
  nodeFetchDeps,
} from "./fetch-page";

const html = (body: string) => ({
  status: 200,
  headers: { "content-type": "text/html; charset=utf-8" },
  body: Readable.from([new TextEncoder().encode(body)]),
});

/** A fake internet: hostnames to addresses, and URLs to responses. */
function fakeNet(
  dns: Record<string, string[]>,
  pages: Record<string, Partial<HopResponse> & { status: number }>,
  dnsExtra: Record<string, readonly string[]> = {},
) {
  const connected: { url: string; address: string }[] = [];
  const deps: FetchDeps = {
    resolve(hostname) {
      const found = dns[hostname] ?? dnsExtra[hostname];
      if (!found) return Promise.reject(new Error("ENOTFOUND"));
      return Promise.resolve(
        found.map(
          (address): ResolvedAddress => ({
            address,
            family: address.includes(":") ? 6 : 4,
          }),
        ),
      );
    },
    request(url, address) {
      connected.push({ url: url.toString(), address: address.address });
      const page = pages[url.toString()];
      if (!page) return Promise.reject(new Error("ECONNREFUSED"));
      return Promise.resolve({ headers: {}, body: Readable.from([]), ...page });
    },
  };
  return { deps, connected };
}

void test("public and private addresses are told apart", () => {
  for (const address of ["93.184.216.34", "8.8.8.8", "2606:4700::1111"])
    assert.ok(isPublicAddress(address), address);
  for (const address of [
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.9",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "::",
    "fe80::1",
    "fd00::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:a9fe:a9fe",
    "64:ff9b::10.0.0.1",
    // IPv4-compatible (::/96) is deprecated and never public, whatever it carries.
    "::7f00:1",
    "::a9fe:a9fe",
    "::127.0.0.1",
    "::8.8.8.8",
    "not-an-address",
  ])
    assert.equal(isPublicAddress(address), false, address);
});

void test("a public page is read and its words extracted", async () => {
  const { deps, connected } = fakeNet(
    { "news.example": ["93.184.216.34"] },
    {
      "https://news.example/story": html(
        "<html><head><title>T</title><script>var x='hidden'</script></head><body><p>First paragraph.</p><p>Second <em>one</em>.</p></body></html>",
      ),
    },
  );
  const read = await fetchPage("https://news.example/story", deps);
  assert.ok(read.kind === "read");
  assert.equal(read.text, "First paragraph.\n\nSecond one.");
  assert.deepEqual(connected, [
    { url: "https://news.example/story", address: "93.184.216.34" },
  ]);
});

void test("a link to a private address is refused before connecting", async () => {
  for (const [link, dns] of [
    ["http://127.0.0.1/admin", {}],
    ["http://[::1]/", {}],
    ["http://169.254.169.254/latest/meta-data", {}],
    ["https://intranet.example/", { "intranet.example": ["10.0.0.5"] }],
    [
      "https://mixed.example/",
      { "mixed.example": ["93.184.216.34", "192.168.0.10"] },
    ],
  ] as const) {
    const { deps, connected } = fakeNet({}, {}, dns);
    const read = await fetchPage(link, deps);
    assert.equal(read.kind === "unread" && read.reason, "not_public", link);
    assert.deepEqual(connected, [], link);
  }
});

void test("a redirect to a private address is refused", async () => {
  const { deps, connected } = fakeNet(
    { "short.example": ["93.184.216.34"], "internal.example": ["10.0.0.7"] },
    {
      "https://short.example/a": {
        status: 302,
        headers: { location: "http://internal.example/secret" },
      },
      "https://short.example/b": {
        status: 301,
        headers: { location: "http://169.254.169.254/" },
      },
    },
  );
  for (const link of ["https://short.example/a", "https://short.example/b"]) {
    const read = await fetchPage(link, deps);
    assert.equal(read.kind === "unread" && read.reason, "not_public", link);
  }
  assert.ok(connected.every((c) => c.address === "93.184.216.34"));
});

void test("redirects are followed at most five times", async () => {
  const hops = Object.fromEntries(
    Array.from({ length: 7 }, (_, i) => [
      `https://loop.example/${i}`,
      { status: 302, headers: { location: `/${i + 1}` } },
    ]),
  );
  const { deps } = fakeNet(
    { "loop.example": ["93.184.216.34"] },
    {
      ...hops,
      "https://loop.example/5": html("<p>Five redirects in.</p>"),
    },
  );
  const five = await fetchPage("https://loop.example/0", deps);
  assert.equal(five.kind, "read");
  const six = await fetchPage("https://loop.example/0", {
    ...deps,
    request: (url, address, signal) =>
      url.pathname === "/5"
        ? Promise.resolve({
            status: 302,
            headers: { location: "/6" },
            body: Readable.from([]),
          })
        : deps.request(url, address, signal),
  });
  assert.equal(six.kind === "unread" && six.reason, "too_many_redirects");
});

void test("other schemes, oversized bodies and other media are not read", async () => {
  const big = new Uint8Array(1024 * 1024);
  const { deps } = fakeNet(
    { "files.example": ["93.184.216.34"] },
    {
      "https://files.example/huge": {
        status: 200,
        headers: { "content-type": "text/html" },
        body: Readable.from(Array.from({ length: 6 }, () => big)),
      },
      "https://files.example/video": {
        status: 200,
        headers: { "content-type": "video/mp4" },
      },
      "https://files.example/paywall": {
        status: 402,
        headers: { "content-type": "text/html" },
      },
    },
  );
  const reason = async (link: string) => {
    const read = await fetchPage(link, deps);
    return read.kind === "unread" ? read.reason : "read";
  };
  assert.equal(await reason("file:///etc/passwd"), "not_public");
  assert.equal(await reason("ftp://files.example/x"), "not_public");
  assert.equal(await reason("https://user:pw@files.example/x"), "not_public");
  assert.equal(await reason("https://files.example/huge"), "too_large");
  assert.equal(await reason("https://files.example/video"), "unsupported_type");
  assert.equal(await reason("https://files.example/paywall"), "http_error");
  assert.equal(await reason("https://nowhere.example/"), "unreachable");
});

void test("pages marked for subscribers only are flagged", async () => {
  const page = await extractText(
    new TextEncoder().encode(
      `<script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":"False"}</script><p>Teaser.</p>`,
    ),
    "text/html",
  );
  assert.deepEqual(page, { text: "Teaser.", paywalled: true });
});

void test(
  "a compressed body that stalls mid-stream ends at the deadline",
  { timeout: 5_000 },
  async (t) => {
    const server = http.createServer((_req, res) => {
      res.writeHead(200, {
        "content-type": "text/html",
        "content-encoding": "gzip",
      });
      const gzip = zlib.createGzip();
      gzip.pipe(res);
      gzip.write("<p>The first words arrive, and then nothing.</p>");
      gzip.flush();
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    t.after(() => {
      server.closeAllConnections();
      server.close();
    });
    const { port } = server.address() as AddressInfo;
    // A public answer for the guard; the real request goes to the local server.
    const deps: FetchDeps = {
      resolve: () => Promise.resolve([{ address: "93.184.216.34", family: 4 }]),
      request: (url, _address, signal) =>
        nodeFetchDeps.request(url, { address: "127.0.0.1", family: 4 }, signal),
    };
    const started = Date.now();
    const read = await fetchPage(`http://stall.example:${port}/`, deps, 300);
    assert.equal(read.kind === "unread" && read.reason, "timeout");
    assert.ok(Date.now() - started < 2_000);
  },
);
