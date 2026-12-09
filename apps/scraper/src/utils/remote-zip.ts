/**
 * Read single entries out of a zip archive on an HTTP server that honours
 * Range requests, without downloading the archive. California's session
 * archives run past a gigabyte, and one bill needs two small entries from them.
 */

import { inflateRawSync } from "node:zlib";

import { fetchWithRetry } from "./fetch.js";

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  localHeaderOffset: number;
}

export interface RemoteZip {
  url: string;
  lastModified: number;
  entries: ReadonlyMap<string, ZipEntry>;
  read(entry: ZipEntry): Promise<Buffer>;
}

const EOCD_SIGNATURE = 0x06054b50;
const ZIP64_LOCATOR_SIGNATURE = 0x07064b50;
const ZIP64_EOCD_SIGNATURE = 0x06064b50;
const CENTRAL_HEADER_SIGNATURE = 0x02014b50;
const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const EOCD_SIZE = 22;
const ZIP64_LOCATOR_SIZE = 20;
const ZIP64_EOCD_SIZE = 56;
const MAX_COMMENT = 0xffff;
const UINT32_MAX = 0xffffffff;
const UINT16_MAX = 0xffff;

export class ZipFormatError extends Error {
  constructor(url: string, reason: string) {
    super(`${url}: ${reason}`);
    this.name = "ZipFormatError";
  }
}

interface RangeResult {
  bytes: Buffer;
  totalSize: number;
  lastModified: number;
}

/**
 * A server that ignores `Range` answers 200 with the whole file, which for a
 * session archive is over a gigabyte. Refuse that instead of reading it.
 */
async function fetchRange(
  fetcher: Fetcher,
  url: string,
  range: string,
): Promise<RangeResult> {
  const res = await fetcher(url, { headers: { Range: `bytes=${range}` } });
  if (res.status !== 206) {
    await res.body?.cancel();
    throw new ZipFormatError(
      url,
      `expected a 206 partial response, got HTTP ${res.status}`,
    );
  }
  const total = /\/(\d+)$/.exec(res.headers.get("content-range") ?? "")?.[1];
  if (!total) throw new ZipFormatError(url, "missing Content-Range total");
  return {
    bytes: Buffer.from(await res.arrayBuffer()),
    totalSize: Number(total),
    lastModified: Date.parse(res.headers.get("last-modified") ?? "") || 0,
  };
}

function findEocd(tail: Buffer): number {
  for (let at = tail.length - EOCD_SIZE; at >= 0; at--) {
    if (tail.readUInt32LE(at) === EOCD_SIGNATURE) return at;
  }
  return -1;
}

async function centralDirectoryBounds(
  fetcher: Fetcher,
  url: string,
  tail: Buffer,
  tailStart: number,
): Promise<{ offset: number; size: number }> {
  const eocd = findEocd(tail);
  if (eocd < 0) throw new ZipFormatError(url, "no end-of-central-directory");

  const entries = tail.readUInt16LE(eocd + 10);
  const size = tail.readUInt32LE(eocd + 12);
  const offset = tail.readUInt32LE(eocd + 16);
  if (entries !== UINT16_MAX && size !== UINT32_MAX && offset !== UINT32_MAX) {
    return { offset, size };
  }

  const locator = eocd - ZIP64_LOCATOR_SIZE;
  if (locator < 0 || tail.readUInt32LE(locator) !== ZIP64_LOCATOR_SIGNATURE) {
    throw new ZipFormatError(url, "zip64 archive without a zip64 locator");
  }
  const zip64Offset = Number(tail.readBigUInt64LE(locator + 8));
  const record =
    zip64Offset >= tailStart
      ? tail.subarray(zip64Offset - tailStart)
      : (
          await fetchRange(
            fetcher,
            url,
            `${zip64Offset}-${zip64Offset + ZIP64_EOCD_SIZE - 1}`,
          )
        ).bytes;
  if (record.readUInt32LE(0) !== ZIP64_EOCD_SIGNATURE) {
    throw new ZipFormatError(url, "bad zip64 end-of-central-directory");
  }
  return {
    size: Number(record.readBigUInt64LE(40)),
    offset: Number(record.readBigUInt64LE(48)),
  };
}

function parseCentralDirectory(url: string, directory: Buffer): ZipEntry[] {
  const entries: ZipEntry[] = [];
  let at = 0;
  while (at + 46 <= directory.length) {
    if (directory.readUInt32LE(at) !== CENTRAL_HEADER_SIGNATURE) {
      throw new ZipFormatError(url, `bad central header at ${at}`);
    }
    const method = directory.readUInt16LE(at + 10);
    let compressedSize = directory.readUInt32LE(at + 20);
    const uncompressedSize = directory.readUInt32LE(at + 24);
    const nameLength = directory.readUInt16LE(at + 28);
    const extraLength = directory.readUInt16LE(at + 30);
    const commentLength = directory.readUInt16LE(at + 32);
    let localHeaderOffset = directory.readUInt32LE(at + 42);
    const name = directory.toString("utf8", at + 46, at + 46 + nameLength);

    // Zip64 stores each oversized field in the extra block, in this order,
    // and only the fields whose 32-bit slot holds the 0xFFFFFFFF marker.
    let extra = at + 46 + nameLength;
    const extraEnd = extra + extraLength;
    while (extra + 4 <= extraEnd) {
      const id = directory.readUInt16LE(extra);
      const length = directory.readUInt16LE(extra + 2);
      if (id === 0x0001) {
        let field = extra + 4;
        if (uncompressedSize === UINT32_MAX) field += 8;
        if (compressedSize === UINT32_MAX) {
          compressedSize = Number(directory.readBigUInt64LE(field));
          field += 8;
        }
        if (localHeaderOffset === UINT32_MAX) {
          localHeaderOffset = Number(directory.readBigUInt64LE(field));
        }
      }
      extra += 4 + length;
    }

    entries.push({ name, method, compressedSize, localHeaderOffset });
    at = extraEnd + commentLength;
  }
  return entries;
}

/** Open a remote zip: one request for its tail, one for its central directory. */
export async function openRemoteZip(
  url: string,
  fetcher: Fetcher = fetchWithRetry,
): Promise<RemoteZip> {
  const tailLength = EOCD_SIZE + MAX_COMMENT + ZIP64_LOCATOR_SIZE;
  const tail = await fetchRange(fetcher, url, `-${tailLength}`);
  const tailStart = tail.totalSize - tail.bytes.length;
  const { offset, size } = await centralDirectoryBounds(
    fetcher,
    url,
    tail.bytes,
    tailStart,
  );
  const directory =
    offset >= tailStart
      ? tail.bytes.subarray(offset - tailStart, offset - tailStart + size)
      : (await fetchRange(fetcher, url, `${offset}-${offset + size - 1}`))
          .bytes;

  const entries = new Map(
    parseCentralDirectory(url, directory).map((entry) => [entry.name, entry]),
  );

  return {
    url,
    lastModified: tail.lastModified,
    entries,
    async read(entry) {
      const start = entry.localHeaderOffset;
      const { bytes: header } = await fetchRange(
        fetcher,
        url,
        `${start}-${start + 29}`,
      );
      if (header.readUInt32LE(0) !== LOCAL_HEADER_SIGNATURE) {
        throw new ZipFormatError(url, `bad local header for ${entry.name}`);
      }
      const dataStart =
        start + 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
      const { bytes: data } =
        entry.compressedSize === 0
          ? { bytes: Buffer.alloc(0) }
          : await fetchRange(
              fetcher,
              url,
              `${dataStart}-${dataStart + entry.compressedSize - 1}`,
            );
      if (entry.method === 0) return data;
      if (entry.method === 8) return inflateRawSync(data);
      throw new ZipFormatError(
        url,
        `${entry.name} uses unsupported compression method ${entry.method}`,
      );
    },
  };
}
