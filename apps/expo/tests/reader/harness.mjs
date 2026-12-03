// Shared setup for the browser tests of the Trillion reader. The reader runs in
// a web view on the phone, so these mount the same engine in headless Chrome.
// They use the installed Google Chrome, so there is no browser to download.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";

export const appDir = fileURLToPath(new URL("../..", import.meta.url));

export async function readJson(pathFromApp) {
  return JSON.parse(
    await readFile(new URL(`../../${pathFromApp}`, import.meta.url)),
  );
}

/** Bundle browser code in memory, so tests always run the current source. */
export async function bundle(options) {
  const result = await build({
    absWorkingDir: appDir,
    bundle: true,
    write: false,
    outfile: "bundle.js",
    jsx: "automatic",
    loader: { ".css": "empty" },
    logLevel: "silent",
    ...options,
  });
  return result.outputFiles[0].text;
}

/** Serve one page with the given script and the reader's stylesheet, in Chrome. */
export async function launch(script) {
  const css = await readFile(
    new URL("../../src/components/trillion/dom/reader.css", import.meta.url),
  );
  const server = createServer((req, res) => {
    if (req.url === "/bundle.js") {
      res.setHeader("Content-Type", "text/javascript");
      res.end(script);
    } else if (req.url === "/reader.css") {
      res.setHeader("Content-Type", "text/css");
      res.end(css);
    } else {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(
        '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/reader.css"><style>html,body{margin:0;height:100%}</style><div id="root" class="trillion-root" style="height:100vh"></div><script src="/bundle.js"></script>',
      );
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ channel: "chrome" });
  return {
    browser,
    url: `http://127.0.0.1:${server.address().port}`,
    async close() {
      await browser.close();
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
  };
}

/** The reader engine as a page global, as the DOM component calls it. */
export const engineBundle = () =>
  bundle({
    entryPoints: ["src/components/trillion/dom/reader-engine.js"],
    format: "iife",
    globalName: "TrillionReader",
  });
