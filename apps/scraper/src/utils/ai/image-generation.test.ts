import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import type { ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";
import sharp from "sharp";

const keys = [
  "SCRAPER_IMAGE_PROVIDER",
  "SCRAPER_IMAGE_MODEL",
  "SCRAPER_FALLBACK_BASE_URL",
  "SCRAPER_FALLBACK_API_KEY",
  "LOCAL_FLUX_BASE_URL",
];
let sequence = 0;
async function setup(t: TestContext, environment: Record<string, string>) {
  const before = { ...process.env };
  for (const key of keys) delete process.env[key];
  Object.assign(process.env, environment);
  t.after(() => {
    for (const key of keys) {
      if (before[key] === undefined) delete process.env[key];
      else process.env[key] = before[key];
    }
  });
  return import(`./image-generation.ts?test=${sequence++}`);
}
async function png() {
  return sharp({
    create: { width: 24, height: 16, channels: 3, background: "#446688" },
  })
    .png()
    .toBuffer();
}
const codex = {
  SCRAPER_IMAGE_PROVIDER: "codex",
  SCRAPER_FALLBACK_BASE_URL: "http://codex.test/v1",
  LOCAL_FLUX_BASE_URL: "http://local.test",
};

/** Local FLUX is called over node:http, so tests serve it for real. */
async function localFlux(
  t: TestContext,
  handler: (body: Record<string, unknown>, res: ServerResponse) => void,
) {
  const requests: string[] = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk: Buffer) => (body += chunk.toString()));
    req.on("end", () => {
      requests.push(`${req.method} ${req.url}`);
      handler(JSON.parse(body) as Record<string, unknown>, res);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, requests };
}

test("Codex header generation uses the subscription endpoint and actual image dimensions", async (t) => {
  const provider = await setup(t, codex);
  const data = await png();
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    calls += 1;
    assert.equal(String(url), "http://codex.test/v1/images/generations");
    const body = JSON.parse(init.body as string);
    assert.equal(body.model, "gpt-image-2");
    assert.equal(body.prompt, "A calm civic scene");
    assert.equal(body.n, 1);
    assert.equal(body.quality, "low");
    assert.equal(body.size, "1536x1024");
    return Response.json({ data: [{ b64_json: data.toString("base64") }] });
  });
  const result = await provider.generateEditorialImage("A calm civic scene");
  assert.equal(calls, 1);
  assert.equal(result?.width, 24);
  assert.equal(result?.height, 16);
  assert.deepEqual(result?.data, data);
});

test("Codex outage falls back to local generation without a hosted-image request", async (t) => {
  const data = await png();
  const local = await localFlux(t, (body, res) => {
    assert.equal(body.prompt, "A calm civic scene");
    assert.equal(body.width, 1024);
    assert.equal(body.height, 768);
    res.writeHead(200, { "content-type": "image/png" }).end(data);
  });
  const provider = await setup(t, {
    ...codex,
    LOCAL_FLUX_BASE_URL: local.baseUrl,
  });
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(String(url));
    return new Response("unavailable", { status: 503 });
  });
  const result = await provider.generateEditorialImage("A calm civic scene");
  assert.deepEqual(result?.data, data);
  assert.equal(result?.mimeType, "image/png");
  assert.deepEqual(calls, ["http://codex.test/v1/images/generations"]);
  assert.deepEqual(local.requests, ["POST /generate"]);
});

test("a local FLUX error status is not returned as an image", async (t) => {
  const local = await localFlux(t, (_body, res) => {
    res.writeHead(500).end("model not loaded");
  });
  const provider = await setup(t, { LOCAL_FLUX_BASE_URL: local.baseUrl });
  assert.equal(await provider.generateLocalPhoto("A street", 64, 64), null);
});

test("invalid Codex image bytes are not returned as a successful generation", async (t) => {
  const provider = await setup(t, { ...codex, LOCAL_FLUX_BASE_URL: "" });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      data: [{ b64_json: Buffer.from("not an image").toString("base64") }],
    }),
  );
  assert.equal(
    await provider.generateEditorialImage("A calm civic scene"),
    null,
  );
});

test("Codex imagery requires its endpoint", async (t) => {
  const provider = await setup(t, { SCRAPER_IMAGE_PROVIDER: "codex" });
  await assert.rejects(
    provider.generateEditorialImage("A calm civic scene"),
    /SCRAPER_FALLBACK_BASE_URL is required/,
  );
});

test("a moderated Codex request never activates another image provider", async (t) => {
  const provider = await setup(t, codex);
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls += 1;
    return Response.json(
      { error: { code: "content_policy_violation" } },
      { status: 400 },
    );
  });
  assert.equal(await provider.generateEditorialImage("A civic scene"), null);
  assert.equal(calls, 1);
});

test("legacy hosted-image helper retains local-first routing in Codex header mode", async (t) => {
  const data = await png();
  const local = await localFlux(t, (_body, res) => {
    res.writeHead(200, { "content-type": "image/png" }).end(data);
  });
  const provider = await setup(t, {
    ...codex,
    LOCAL_FLUX_BASE_URL: local.baseUrl,
  });
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(String(url));
    return new Response(data, { headers: { "content-type": "image/png" } });
  });
  assert.ok(await provider.generateImage("A calm civic scene", 0));
  assert.deepEqual(calls, []);
  assert.deepEqual(local.requests, ["POST /generate"]);
});
