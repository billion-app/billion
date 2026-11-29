/**
 * The phone app's palette: true black, neutral greys, the reader's chosen
 * theme colour and a small set of warm, high-contrast accents. There is no blue. These override the shared Digest tokens for
 * Expo only, so the web reader keeps its own look.
 */

/** iOS dark-appearance surface ramp. */
import { accent, accentAlpha } from "./accent";

export const planes = {
  navy: "#000000", // primary canvas (name kept for existing consumers)
  slate: "#1C1C1E", // cards, grouped content
  surface: "#2C2C2E", // popovers, nested elements, icon tiles
  hi: "#3A3A3C", // pressed state
  ink: "#0A0A0A",
  paper: "#F2F2F2",
} as const;

export const hair = {
  1: "rgba(255,255,255,0.08)",
  2: "rgba(255,255,255,0.14)",
  3: "rgba(255,255,255,0.22)",
} as const;

export const digest = {
  /** The theme colour: selected tab, progress, section accents */
  spark: accent.main,
  /** Actions share the theme colour; words on it are black. */
  primary: accent.main,
  linkOnNight: accent.main,
  copper: accent.main,
  inkOnNight: "#FFFFFF",
  inkOnPaper: "#000000",
  /** Secondary text. 7:1 on black, 5.9:1 on cards. */
  quiet: "#A1A1A1",
  border: "#38383A",
  badgeAmber: "#E8B23A",
  badgeSand: "#CDB89A",
  badgeLeaf: "#8FCB7A",
} as const;

/**
 * One colour per subject, never per party or opinion. The phone uses no blue at
 * all, and red is kept away from anything that represents a side of a debate.
 */
export const topicColors = {
  gold: accent.main,
  orange: "#FF9F0A",
  coral: "#FF7A72",
  green: "#30D158",
  pink: "#FF6B9A",
  rose: "#F49AC1",
} as const;

/** A path that ended without becoming law. */
export const stoppedColor = "#FF453A";

export const DigestRadii = {
  card: 28,
  coverArt: 18,
  menu: 22,
  menuRow: 14,
  tabActivePill: 26,
  dot: 99,
  sourcePill: 99,
} as const;

export const DigestHair = {
  sectionRule: "rgba(255,255,255,0.14)",
  cardBorder: "rgba(255,255,255,0.08)",
  coverBorder: "rgba(255,255,255,0.08)",
  coverRule: "rgba(255,255,255,0.14)",
  menuBorder: "rgba(255,255,255,0.14)",
  menuRowOn: accentAlpha(0.16),
  tabActivePill: "rgba(255,255,255,0.14)",
  menuScrim: "rgba(0,0,0,0.6)",
  inkFaint: "rgba(0,0,0,0.04)",
  inkHair: "rgba(0,0,0,0.10)",
  inkBorder: "rgba(0,0,0,0.12)",
  inkWash: "rgba(0,0,0,0.14)",
  inkMuted: "rgba(0,0,0,0.46)",
  inkHint: "rgba(0,0,0,0.56)",
  inkSecondary: "rgba(0,0,0,0.74)",
} as const;

export const BillReaderPalette = {
  canvas: planes.navy,
  surface: planes.slate,
  accent: digest.spark,
  link: digest.inkOnNight,
  secondary: digest.spark,
  reading: "#EBEBEB",
  text: digest.inkOnNight,
  muted: digest.quiet,
  rule: DigestHair.sectionRule,
  wash: DigestHair.cardBorder,
} as const;

export const contentType = {
  bill: { color: accent.main, label: "BILL" },
  exec: { color: "#FF7A72", label: "EXECUTIVE" },
  court: { color: "#E8B23A", label: "CASE" },
  news: { color: "#A1A1A1", label: "NEWS" },
  local: { color: accent.main, label: "LOCAL" },
} as const;

/**
 * San Francisco, the iOS system face. Spread these into a text style:
 * `title: { ...sf.heavy, fontSize: 34 }`. The system font carries weight
 * separately from family, so a family name alone would lose it.
 */
export const sf = {
  regular: { fontFamily: "System", fontWeight: "400" },
  medium: { fontFamily: "System", fontWeight: "500" },
  semibold: { fontFamily: "System", fontWeight: "600" },
  bold: { fontFamily: "System", fontWeight: "700" },
  heavy: { fontFamily: "System", fontWeight: "800" },
  italic: { fontFamily: "System", fontWeight: "400", fontStyle: "italic" },
  boldItalic: { fontFamily: "System", fontWeight: "700", fontStyle: "italic" },
} as const;

/** Descriptive interest categories, never a score or party affiliation. */
export const interestColors = {
  labor: "#E9C46A",
  business: "#F4A261",
  housing: "#E5989B",
  health: "#C0D99B",
  environment: "#9BD18B",
  education: "#D5C5A9",
  rights: "#DDA0B5",
  foreign_policy: "#EAC697",
  unknown: "#B8B8B8",
} as const;

/** The two sides of the dual lens. */
export const lensColors = {
  proponents: "#8FD65A",
  opponents: "#F2B56B",
} as const;
