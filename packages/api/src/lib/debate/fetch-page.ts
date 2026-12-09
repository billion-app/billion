/**
 * Reads the page a person quoted, for the quote check (owner, Dec 9).
 *
 * The link comes from a stranger, so the fetch refuses anything that is not a
 * public web address: only http and https, every resolved address checked
 * before connecting, the connection pinned to the address that was checked
 * (so a second DNS answer can't swap in a private one), and the same checks
 * again on every redirect. Reads are bounded in time, size and redirects.
 */
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import { pipeline, Readable } from "node:stream";
import zlib from "node:zlib";
import type { IncomingHttpHeaders } from "node:http";
import { load } from "cheerio";

export const FETCH_LIMITS = {
  redirects: 5,
  timeoutMs: 8_000,
  bytes: 5 * 1024 * 1024,
} as const;

/** Plain and identifying only Billion, never the person who posted. */
export const SOURCE_CHECK_USER_AGENT =
  "BillionSourceCheck/1.0 (+https://billion-news.app)";

export interface ResolvedAddress {
  address: string;
  family: 4 | 6;
}

export interface HopResponse {
  status: number;
  headers: IncomingHttpHeaders;
  /** Decoded (decompressed) body bytes. */
  body: AsyncIterable<Uint8Array>;
}

/** The network, injectable so the guard can be tested without one. */
export interface FetchDeps {
  resolve(hostname: string): Promise<ResolvedAddress[]>;
  /** One request to `url`, connected to exactly `address`. No redirects. */
  request(
    url: URL,
    address: ResolvedAddress,
    signal: AbortSignal,
  ): Promise<HopResponse>;
}

export type UnreadReason =
  | "not_public"
  | "too_many_redirects"
  | "timeout"
  | "too_large"
  | "http_error"
  | "unsupported_type"
  | "unreachable";

export type PageRead =
  | {
      kind: "read";
      finalUrl: string;
      httpStatus: number;
      contentType: string;
      text: string;
      /** The page says its full text is for subscribers (schema.org markup). */
      paywalled: boolean;
    }
  | {
      kind: "unread";
      reason: UnreadReason;
      finalUrl: string;
      httpStatus: number | null;
      contentType: string | null;
    };

const blocked = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  blocked.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of [
  // IPv4-compatible addresses (deprecated); also covers :: and ::1.
  ["::", 96],
  ["64:ff9b:1::", 48],
  ["100::", 64],
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
] as const)
  blocked.addSubnet(network, prefix, "ipv6");

/** An IPv4 address carried inside an IPv6 one (mapped or NAT64). */
function embeddedIpv4(address: string): string | null {
  const lower = address.toLowerCase();
  const dotted = /^(?:::ffff:|64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (dotted?.[1]) return dotted[1];
  const hex = /^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(
    lower,
  );
  if (!hex?.[1] || !hex[2]) return null;
  const high = parseInt(hex[1], 16);
  const low = parseInt(hex[2], 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join(".");
}

/** True only for an address on the public internet. */
export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  if (family !== 6) return false;
  const inner = embeddedIpv4(address);
  if (inner) return isPublicAddress(inner);
  return !blocked.check(address, "ipv6");
}

const SUPPORTED =
  /^(text\/html|application\/xhtml\+xml|text\/plain|application\/pdf)$/;

export async function fetchPage(
  link: string,
  deps: FetchDeps = nodeFetchDeps,
  timeoutMs: number = FETCH_LIMITS.timeoutMs,
): Promise<PageRead> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let url = new URL(link);
  const unread = (
    reason: UnreadReason,
    httpStatus: number | null = null,
    contentType: string | null = null,
  ): PageRead => ({
    kind: "unread",
    reason,
    finalUrl: url.toString(),
    httpStatus,
    contentType,
  });
  try {
    for (let hop = 0; hop <= FETCH_LIMITS.redirects; hop++) {
      if (
        (url.protocol !== "http:" && url.protocol !== "https:") ||
        url.username ||
        url.password
      )
        return unread("not_public");
      const hostname = url.hostname.replace(/^\[|\]$/g, "");
      let addresses: ResolvedAddress[];
      try {
        addresses = await untilAborted(
          literalAddress(hostname) ?? deps.resolve(hostname),
          controller.signal,
        );
      } catch {
        return unread(controller.signal.aborted ? "timeout" : "unreachable");
      }
      const address = addresses[0];
      if (!address || !addresses.every((a) => isPublicAddress(a.address)))
        return unread("not_public");

      const response = await deps.request(url, address, controller.signal);
      const location = response.headers.location;
      if (response.status >= 300 && response.status < 400 && location) {
        drain(response.body);
        url = new URL(location, url);
        continue;
      }
      const contentType =
        response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() ??
        "";
      if (response.status >= 400) {
        drain(response.body);
        return unread("http_error", response.status, contentType || null);
      }
      if (!SUPPORTED.test(contentType)) {
        drain(response.body);
        return unread("unsupported_type", response.status, contentType || null);
      }
      const bytes = await untilAborted(
        readCapped(response.body, FETCH_LIMITS.bytes),
        controller.signal,
      ).finally(() => drain(response.body));
      if (!bytes) return unread("too_large", response.status, contentType);
      const charset = /charset=([\w-]+)/i.exec(
        response.headers["content-type"] ?? "",
      )?.[1];
      const page = await untilAborted(
        extractText(bytes, contentType, charset),
        controller.signal,
      );
      return {
        kind: "read",
        finalUrl: url.toString(),
        httpStatus: response.status,
        contentType,
        ...page,
      };
    }
    return unread("too_many_redirects");
  } catch {
    return unread(controller.signal.aborted ? "timeout" : "unreachable");
  } finally {
    clearTimeout(timer);
  }
}

function literalAddress(hostname: string) {
  const family = isIP(hostname);
  return family === 4 || family === 6
    ? Promise.resolve([{ address: hostname, family } as ResolvedAddress])
    : null;
}

/** Stop waiting when time is up, for work that can't be cancelled (DNS, PDF parsing). */
function untilAborted<T>(promise: Promise<T>, signal: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(new Error("aborted"));
    if (signal.aborted) abort();
    signal.addEventListener("abort", abort, { once: true });
    promise.then(resolve, reject).finally(() => {
      signal.removeEventListener("abort", abort);
    });
  });
}

function drain(body: AsyncIterable<Uint8Array>) {
  if (body instanceof Readable) body.destroy();
}

async function readCapped(
  body: AsyncIterable<Uint8Array>,
  cap: number,
): Promise<Uint8Array | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of body) {
    size += chunk.byteLength;
    if (size > cap) {
      drain(body);
      return null;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const BLOCKS =
  "address,article,aside,blockquote,br,dd,div,dl,dt,figcaption,figure,footer,h1,h2,h3,h4,h5,h6,header,hr,li,main,nav,ol,p,pre,section,table,td,th,tr,ul";

/** The words a reader would see on the page, in order. */
export async function extractText(
  bytes: Uint8Array,
  contentType: string,
  charset?: string,
): Promise<{ text: string; paywalled: boolean }> {
  if (contentType === "application/pdf") {
    const { extractText: pdfText } = await import("unpdf");
    const { text } = await pdfText(new Uint8Array(bytes), { mergePages: true });
    return { text: text.replace(/\s+/g, " ").trim(), paywalled: false };
  }
  let decoded: string;
  try {
    decoded = new TextDecoder(charset ?? "utf-8").decode(bytes);
  } catch {
    decoded = new TextDecoder("utf-8").decode(bytes);
  }
  if (contentType === "text/plain")
    return { text: paragraphs(decoded), paywalled: false };
  const paywalled = /"isAccessibleForFree"\s*:\s*"?false"?/i.test(decoded);
  const $ = load(decoded);
  $("script,style,noscript,template,svg,iframe,head").remove();
  $(BLOCKS).each((_, element) => {
    $(element).before("\n").after("\n");
  });
  return { text: paragraphs($.root().text()), paywalled };
}

/** Spaces collapsed, with a blank line between blocks so the saved copy reads as paragraphs. */
function paragraphs(text: string): string {
  return text
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n\s*/g, "\n\n")
    .trim();
}

export function contentHash(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function decoderFor(encoding: string | undefined) {
  if (encoding === "gzip" || encoding === "x-gzip") return zlib.createGunzip();
  if (encoding === "deflate") return zlib.createInflate();
  if (encoding === "br") return zlib.createBrotliDecompress();
  return null;
}

export const nodeFetchDeps: FetchDeps = {
  async resolve(hostname) {
    const found = await lookup(hostname, { all: true, verbatim: true });
    return found.map((a) => ({
      address: a.address,
      family: a.family === 6 ? 6 : 4,
    }));
  },
  request(url, address, signal) {
    const client = url.protocol === "https:" ? https : http;
    return new Promise((resolve, reject) => {
      const request = client.get(
        url.toString(),
        {
          signal,
          headers: {
            "user-agent": SOURCE_CHECK_USER_AGENT,
            accept:
              "text/html,application/xhtml+xml,application/pdf,text/plain;q=0.9,*/*;q=0.1",
            "accept-encoding": "gzip, deflate, br",
          },
          // Connect to the address that passed the check, never a fresh lookup.
          lookup: (_host, options, callback) => {
            if ((options as { all?: boolean }).all)
              (
                callback as unknown as (
                  error: null,
                  addresses: { address: string; family: number }[],
                ) => void
              )(null, [address]);
            else callback(null, address.address, address.family);
          },
        },
        (response) => {
          const decoder = decoderFor(response.headers["content-encoding"]);
          // pipeline, not pipe: when the response is destroyed (the deadline),
          // the decoder is destroyed too, so a reader waiting on it ends.
          const body = decoder
            ? pipeline(response, decoder, () => undefined)
            : response;
          resolve({
            status: response.statusCode ?? 0,
            headers: response.headers,
            body,
          });
        },
      );
      request.on("error", reject);
    });
  },
};
