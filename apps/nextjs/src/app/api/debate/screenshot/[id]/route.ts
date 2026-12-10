import { readScreenshot } from "@acme/api/lib/debate/evidence-files";

/**
 * A screenshot someone attached as evidence for a quote. Public, like the
 * post that cites it; served only as the image type it was checked as.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const screenshot = await readScreenshot((await params).id);
  if (!screenshot) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(screenshot.data), {
    headers: {
      "Content-Type": screenshot.contentType,
      "Content-Length": String(screenshot.data.byteLength),
      // Never on a shared cache, so a deleted account's screenshot stops loading.
      "Cache-Control": "private, max-age=86400",
      "Content-Security-Policy": "default-src 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
