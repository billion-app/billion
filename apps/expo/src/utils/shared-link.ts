/**
 * A debate or puzzle link from outside the app: the https page a share points
 * at (universal link) or the `billion://` link its "Open in app" button uses.
 */

export interface SharedLink {
  kind: "debate" | "puzzle";
  /** The app route that shows it. */
  href: string;
  /** Who sent it, when the link says so. */
  sender: string | null;
}

/** Shares are made from the www host; the apex is what people type. */
const WEB_HOSTS = new Set(["billion-news.app", "www.billion-news.app"]);

const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

const APP_ROUTES = [
  { kind: "debate", path: new RegExp(`^debate/(${ID})$`, "i") },
  { kind: "debate", path: new RegExp(`^debate/post/(${ID})$`, "i") },
  { kind: "puzzle", path: /^puzzle$/ },
] as const;

/** A link is typed by anyone, so only something that reads as a name is shown. */
const NAME = /^[\p{L}\p{M}\p{N} .'’-]{1,30}$/u;

function senderName(query: URLSearchParams): string | null {
  const name = query.get("from")?.replace(/\s+/g, " ").trim();
  return name && NAME.test(name) ? name : null;
}

export function parseSharedLink(url: string): SharedLink | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const sender = senderName(parsed.searchParams);
  const path = parsed.pathname.replace(/^\/+|\/+$/g, "");

  if (parsed.protocol === "https:" && WEB_HOSTS.has(parsed.hostname)) {
    // The website calls a debate `/d/<id>`; the app calls it `/debate/<id>`.
    const debate = new RegExp(`^d/(${ID})$`, "i").exec(path)?.[1];
    if (debate) return { kind: "debate", href: `/debate/${debate}`, sender };
    if (path === "puzzle") return { kind: "puzzle", href: "/puzzle", sender };
    return null;
  }

  if (parsed.protocol !== "billion:") return null;
  // In `billion://debate/<id>` the first segment parses as the host.
  const route = [parsed.host, path].filter(Boolean).join("/");
  const match = APP_ROUTES.find((entry) => entry.path.test(route));
  return match ? { kind: match.kind, href: `/${route}`, sender } : null;
}
