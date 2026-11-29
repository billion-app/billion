/**
 * The one colour a reader can change. Each theme is a family of warm, light
 * colours chosen to sit on true black: the main one carries words on black and
 * black words on itself. None is blue.
 *
 * Styles are built once, as the app starts, so the choice is read before any
 * screen loads (see load-accent) and a new choice restarts the app.
 */

export interface Accent {
  /** Text, fills and selected states. */
  main: string;
  /** Highlights in drawings. */
  bright: string;
  /** Glints. */
  pale: string;
  /** A step darker, in drawings. */
  mid: string;
  /** Outlines. */
  deep: string;
  /** Marks drawn on top of the main colour. */
  shade: string;
  /** An icon badge that holds a white symbol. */
  badge: string;
  /** A second warm colour beside the main one in drawings. */
  partner: string;
  partnerDeep: string;
}

export const ACCENTS = {
  gold: {
    main: "#FFD60A",
    bright: "#FFE866",
    pale: "#FFF3C4",
    mid: "#D9B514",
    deep: "#B8860B",
    shade: "#4A3300",
    badge: "#C99700",
    partner: "#FF9F0A",
    partnerDeep: "#D97F00",
  },
  ivory: {
    main: "#F2E6C9",
    bright: "#FFF6E0",
    pale: "#FFFBF0",
    mid: "#CDBB93",
    deep: "#9C8760",
    shade: "#3D321C",
    badge: "#8F7C57",
    partner: "#E0AE72",
    partnerDeep: "#B98445",
  },
  tangerine: {
    main: "#FF9A3D",
    bright: "#FFBE80",
    pale: "#FFE3C7",
    mid: "#E07B20",
    deep: "#B05A10",
    shade: "#4A2300",
    badge: "#CF660C",
    partner: "#FF6F4F",
    partnerDeep: "#CC4A2E",
  },
  rose: {
    main: "#FF8FB0",
    bright: "#FFBBD0",
    pale: "#FFE3EC",
    mid: "#E0668C",
    deep: "#B04565",
    shade: "#4A1225",
    badge: "#D0527A",
    partner: "#FFB08A",
    partnerDeep: "#D9835C",
  },
  leaf: {
    main: "#6FDD8B",
    bright: "#A9EFB9",
    pale: "#DCF9E2",
    mid: "#48B866",
    deep: "#2F8A48",
    shade: "#0C3517",
    badge: "#2A8C47",
    partner: "#D5E45C",
    partnerDeep: "#A6B52E",
  },
  lime: {
    main: "#CFEF4E",
    bright: "#E5F995",
    pale: "#F5FDD6",
    mid: "#ABCB30",
    deep: "#7C9618",
    shade: "#2A3403",
    badge: "#6F8714",
    partner: "#6FDD8B",
    partnerDeep: "#3FA85C",
  },
} as const satisfies Record<string, Accent>;

export type AccentId = keyof typeof ACCENTS;

export const ACCENT_IDS = Object.keys(ACCENTS) as AccentId[];

export function isAccentId(value: unknown): value is AccentId {
  return typeof value === "string" && Object.hasOwn(ACCENTS, value);
}

/** Set by load-accent before the app's screens are loaded. */
const chosen = (globalThis as { __billionAccent?: unknown }).__billionAccent;

export const accentId: AccentId = isAccentId(chosen) ? chosen : "gold";
export const accent: Accent = ACCENTS[accentId];

/** A see-through tint of the theme colour. */
export function accentAlpha(alpha: number, tone: keyof Accent = "main") {
  const hex = accent[tone];
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgba(${r},${g},${b},${alpha})`;
}
