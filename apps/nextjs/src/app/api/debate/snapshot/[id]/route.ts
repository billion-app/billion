import { readSnapshot } from "@acme/api/lib/debate/evidence-files";

import type { ReaderLanguage } from "~/app/_lib/reader-language";
import { readerLanguage } from "~/app/_lib/reader-language";

const COPY: Record<
  ReaderLanguage,
  { title: string; intro: string; original: string; note: string }
> = {
  en: {
    title: "Billion's saved copy",
    intro: "The words Billion read on this page on {date}.",
    original: "Open the page as it is now",
    note: "A quote marked as checked was found in these words. Links, pictures and layout are left out.",
  },
  es: {
    title: "Copia guardada por Billion",
    intro: "Las palabras que Billion leyó en esta página el {date}.",
    original: "Abrir la página como está ahora",
    note: "Una cita marcada como comprobada se encontró en estas palabras. Se omiten enlaces, imágenes y diseño.",
  },
  zh: {
    title: "Billion 保存的副本",
    intro: "Billion 于 {date} 在此页面读到的文字。",
    original: "打开此页面的当前版本",
    note: "标为已核对的引文是在这些文字中找到的。链接、图片和排版已略去。",
  },
};

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] ?? c,
  );

/**
 * The text Billion saved from a quoted page, so any reader can see what a
 * quote was checked against (P4). Plain text only: nothing from the page
 * runs here.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const snapshot = await readSnapshot((await params).id);
  if (!snapshot) return new Response("Not found", { status: 404 });
  const language = readerLanguage(
    new URL(request.url).searchParams.get("lang"),
  );
  const copy = COPY[language];
  const date = snapshot.fetchedAt.toLocaleDateString(language, {
    dateStyle: "long",
    timeZone: "UTC",
  });
  const original = /^https?:\/\//.test(snapshot.finalUrl)
    ? snapshot.finalUrl
    : snapshot.url;
  const html = `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escape(copy.title)}</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #000; color: #f3f5f7; font: 17px/1.55 -apple-system, system-ui, sans-serif; }
  main { max-width: 680px; margin: 0 auto; padding: 24px 20px 64px; }
  h1 { font-size: 22px; margin: 0 0 8px; }
  .meta { color: #8e8e93; font-size: 15px; margin: 0 0 4px; overflow-wrap: anywhere; }
  a { color: #ffd60a; }
  hr { border: 0; border-top: 1px solid #2a2a2c; margin: 20px 0; }
  .text { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
</head>
<body>
<main>
<h1>${escape(copy.title)}</h1>
<p class="meta">${escape(copy.intro.replace("{date}", date))}</p>
<p class="meta">${escape(original)}</p>
<p class="meta"><a href="${escape(original)}" rel="noopener noreferrer nofollow">${escape(copy.original)}</a></p>
<p class="meta">${escape(copy.note)}</p>
<hr>
<div class="text">${escape(snapshot.text)}</div>
</main>
</body>
</html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
