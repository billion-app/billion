/**
 * Public URLs for things shared out of the app, tagged with where the share
 * started. Kept free of React Native so it can be tested on its own.
 */

/** Where in the app a share started, so the surfaces can be told apart. */
export type ShareSurface =
  | "article_header"
  | "screenshot"
  | "card_menu"
  | "debate"
  | "mind_change"
  | "puzzle"
  | "challenge";

export type ShareLanguage = "en" | "es" | "zh";

/** A page on the web app that a share can open. */
export type SharePage =
  | { kind: "record"; id: string }
  | { kind: "debate"; id: string }
  /** One argument in a debate; `from` is the sender's public debate name. */
  | { kind: "challenge"; debateId: string; postId: string; from?: string }
  | { kind: "puzzle" };

function pathOf(page: SharePage): string {
  switch (page.kind) {
    case "record":
      return `/b/${encodeURIComponent(page.id)}`;
    case "debate":
      return `/d/${encodeURIComponent(page.id)}`;
    // The debate's own path, so installed builds already open the link.
    case "challenge":
      return `/d/${encodeURIComponent(page.debateId)}`;
    case "puzzle":
      return "/puzzle";
  }
}

export function taggedShareUrl(
  base: string,
  page: SharePage,
  surface: ShareSurface,
  language: ShareLanguage = "en",
): string {
  const params = [
    `lang=${language}`,
    "utm_source=app",
    "utm_medium=share",
    `utm_campaign=${encodeURIComponent(surface)}`,
  ];
  if (page.kind === "challenge") {
    params.push(`post=${encodeURIComponent(page.postId)}`);
    if (page.from) params.push(`from=${encodeURIComponent(page.from)}`);
  }
  return `${base.replace(/\/$/, "")}${pathOf(page)}?${params.join("&")}`;
}

/** The host a card prints at its foot, such as `billion-news.app`. */
export function shareHost(base: string): string {
  return base.replace(/^[a-z]+:\/\//i, "").replace(/\/.*$/, "");
}
