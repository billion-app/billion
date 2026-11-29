/**
 * Consolidated Styles for the Expo Native App
 * Billion — true black, system materials, San Francisco.
 *
 * This is the SINGLE SOURCE OF TRUTH for all styling in the app.
 * Import everything you need from here: `import { ... } from "~/styles"`
 *
 * Type is the system face. Spread a weight into a text style:
 * `{ ...sf.heavy, fontSize: 34 }`.
 */

import { StyleSheet } from "react-native";

import { DigestSpace as sharedSpace } from "@acme/ui/digest-tokens";
import {
  fontSize,
  fontWeight,
  shadows,
  colors as sharedColors,
} from "@acme/ui/theme-tokens";

import type { contentType } from "./design/apple-tokens";
import { appleDarkTheme, resolveAppTheme } from "./app-theme";
import { digest, DigestHair, planes, sf } from "./design/apple-tokens";

// Re-export everything from theme-tokens so you only need to import from one place
export { fontSize, fontWeight, shadows } from "@acme/ui/theme-tokens";

/**
 * The shared colour set with every blue replaced. The web reader keeps its own;
 * the phone never shows blue.
 */
export const colors = {
  ...sharedColors,
  navy: { base: planes.navy, elevated: planes.slate, higher: planes.surface },
  bill: digest.spark,
  civicBlue: digest.spark,
  executive: "#FF7A72",
  deepIndigo: "#FF7A72",
  case: "#E8B23A",
  teal: "#E8B23A",
  general: "#9E9E9E",
  textSecondary: digest.quiet,
};

/** The phone is dark only, so the shared light and dark themes are replaced. */
export const darkTheme = appleDarkTheme;

// ============================================================================
// DIGEST TOKENS — planes, hairlines, accents, radii, spacing
// Colour, hairline and radius roles are the phone's Apple palette from
// ./design/apple-tokens. Spacing and descriptive category colours stay shared
// with the web reader through @acme/ui/digest-tokens.
// ============================================================================

export {
  BillReaderPalette,
  contentType,
  digest,
  DigestHair,
  DigestRadii,
  hair,
  interestColors,
  lensColors,
  planes,
  sf,
  stoppedColor,
  topicColors,
} from "./design/apple-tokens";
export { BillReaderSpace } from "@acme/ui/digest-tokens";

/** The shared rhythm, on the phone's 20-point screen margin. */
export const DigestSpace = { ...sharedSpace, screenPadX: 20 } as const;

/**
 * Compatibility bag used by Digest screens. Values are aliases of `planes` +
 * `digest` in ./design/apple-tokens.
 */
export const DigestPalette = {
  night: planes.navy,
  canvas: planes.navy,
  stone: planes.slate,
  card: planes.slate,
  paper: planes.paper,
  cream: planes.paper,
  ink: digest.inkOnPaper,
  inkOnNight: digest.inkOnNight,
  spark: digest.spark,
  copper: digest.copper,
  primary: digest.primary,
  linkOnNight: digest.linkOnNight,
  quiet: digest.quiet,
  border: digest.border,
  badgeAmber: digest.badgeAmber,
  badgeSand: digest.badgeSand,
  badgeLeaf: digest.badgeLeaf,
} as const;

export type DigestPaletteKey = keyof typeof DigestPalette;

/** Color roles mapped from Digest home (night cover + paper brief). */
export const DigestColor = {
  screenBg: DigestPalette.canvas,
  cardBg: DigestPalette.card,
  paperBg: DigestPalette.paper,
  creamBg: DigestPalette.cream,
  textOnNight: DigestPalette.inkOnNight,
  textOnPaper: DigestPalette.ink,
  accent: DigestPalette.spark,
  primary: DigestPalette.primary,
  copper: DigestPalette.copper,
  muted: DigestPalette.quiet,
  border: DigestPalette.border,
  menuBg: DigestPalette.stone,
  badgeAmber: DigestPalette.badgeAmber,
  badgeSand: DigestPalette.badgeSand,
  badgeLeaf: DigestPalette.badgeLeaf,
} as const;

/** Shadows from Digest greeting location menu. */
export const DigestShadow = {
  menu: {
    shadowColor: DigestPalette.night,
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
} as const;

/** Card geometry from Digest local rail. */
export const DigestCardLayout = {
  width: 334,
  photoHeight: 190,
  snapInterval: 292,
  coverArtWidth: 116,
  coverArtHeight: 138,
} as const;

/** Tab bar active/inactive roles. */
export const DigestTabBar = {
  background: DigestPalette.canvas,
  borderTop: DigestPalette.border,
  active: DigestPalette.spark,
  inactive: "#EBEBEB",
  activePillBg: DigestHair.tabActivePill,
  iconSize: 22,
  labelSize: 11,
} as const;

/** Bottom padding a tab screen adds (plus the safe area) to clear the floating bar. */
export const TAB_BAR_CLEARANCE = 88;

export type ContentTypeKey = keyof typeof contentType;

/** Map a backend content type onto a contentType key */
export function resolveType(type: string): ContentTypeKey {
  switch (type) {
    case "bill":
      return "bill";
    case "government_content":
    case "exec":
      return "exec";
    case "court_case":
    case "court":
      return "court";
    case "local":
      return "local";
    default:
      return "news";
  }
}

// ============================================================================
// BRAND FONT FAMILIES
// ============================================================================

const systemFamily = {
  regular: "System",
  medium: "System",
  semibold: "System",
  bold: "System",
  italic: "System",
  boldItalic: "System",
};

/**
 * Family names only. Weight lives in `sf`, which is what styles should spread.
 */
export const fontDisplay = systemFamily;
export const fontEditorial = systemFamily;
export const fontBody = systemFamily;

/** Article interiors retain Digest’s display, editorial and body families. */
export const BillReaderType = {
  display: {
    ...sf.heavy,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.6,
  },
  title: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 31,
    letterSpacing: -0.5,
  },
  body: {
    ...sf.regular,
    fontSize: 19,
    lineHeight: 29,
  },
  label: {
    ...sf.medium,
    fontSize: 16,
    lineHeight: 23,
  },
  action: {
    ...sf.semibold,
    fontSize: 18,
    lineHeight: 25,
  },
} as const;

/** Typography roles used by Digest chrome (import from ~/styles only). */
export const DigestFonts = {
  display: fontDisplay,
  editorial: fontEditorial,
  body: fontBody,
  /** Greeting ceremony only (iOS Snell Roundhand / GreatVibes). */
  greetingScript: {
    ios: "Snell Roundhand",
    default: "GreatVibes-Regular",
  },
} as const;

export const DigestType = {
  sectionEyebrow: {
    ...sf.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 2.1,
    color: DigestPalette.quiet,
  },
  sectionTitle: {
    ...sf.heavy,
    fontSize: 29,
    lineHeight: 34,
    letterSpacing: -0.7,
    color: DigestPalette.inkOnNight,
  },
  alsoTitle: {
    ...sf.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.4,
    textTransform: "uppercase" as const,
    color: DigestPalette.inkOnNight,
  },
  cardKicker: {
    ...sf.bold,
    fontSize: 10.5,
    letterSpacing: 0.15,
    color: DigestPalette.quiet,
  },
  cardTitle: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.45,
    color: DigestPalette.inkOnNight,
  },
  cardDek: {
    ...sf.medium,
    fontSize: 13.5,
    lineHeight: 19,
    color: DigestPalette.quiet,
  },
  coverKicker: {
    ...sf.bold,
    fontSize: 10.5,
    letterSpacing: 1.4,
    color: DigestPalette.quiet,
  },
  coverHeadline: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.45,
    color: DigestPalette.inkOnNight,
  },
  coverMeta: {
    ...sf.regular,
    fontSize: 11,
    color: DigestPalette.quiet,
  },
  sourcePill: {
    ...sf.bold,
    fontSize: 10.5,
    letterSpacing: 0.35,
    color: DigestPalette.ink,
  },
  brandLockup: {
    ...sf.bold,
    fontSize: 17,
    letterSpacing: -0.3,
    color: DigestPalette.inkOnNight,
  },
  tabLabel: {
    ...sf.semibold,
    fontSize: 11,
    letterSpacing: 0.15,
  },
} as const;

/** @deprecated Use fontDisplay, fontEditorial, fontBody instead */
export const fonts = {
  bodySemibold: fontBody.semibold,
  editorialRegular: fontEditorial.regular,
  body: fontBody.regular,
  bodyMedium: fontBody.medium,
};

// ============================================================================
// THEME HOOK - Use this to get the current theme based on color scheme
// ============================================================================

export type Theme = ReturnType<typeof resolveAppTheme>["theme"];

export function useTheme(): {
  theme: Theme;
  colorScheme: "light" | "dark";
  isDark: boolean;
} {
  return resolveAppTheme(null);
}

// ============================================================================
// SPACING HELPERS - Pre-computed pixel values for use in StyleSheet.create()
// ============================================================================

/** Pre-computed spacing values in pixels (spacing token * 16) */
export const sp = {
  0: 0,
  1: 4, // 0.25 * 16
  2: 8, // 0.5 * 16
  3: 12, // 0.75 * 16
  4: 16, // 1 * 16
  5: 20, // 1.25 * 16
  6: 24, // 1.5 * 16
  8: 32, // 2 * 16
  10: 40, // 2.5 * 16
  12: 48, // 3 * 16
  16: 64, // 4 * 16
  20: 80, // 5 * 16
  24: 96, // 6 * 16
} as const;
// export const sp = (key: keyof typeof spacing): number => spacing[key] * 16;
/** Pre-computed radius values in pixels (radius token * 16) */
export const rd = {
  none: 0,
  sm: 6, // 0.375 * 16
  md: 8, // 0.5 * 16
  lg: 12, // 0.75 * 16
  xl: 16, // 1 * 16
  "2xl": 24, // 1.5 * 16
  full: 9999,
} as const;
// export const rd = (key: keyof typeof radius): number => {
//   const value = radius[key];
//   return typeof value === "number" ? value * 16 : value;
// };
// ============================================================================
// COMMON LAYOUT STYLES
// ============================================================================

export const layout = StyleSheet.create({
  // Flex containers
  flex1: { flex: 1 },
  row: { flexDirection: "row" },
  column: { flexDirection: "column" },
  center: { alignItems: "center", justifyContent: "center" },
  centerX: { alignItems: "center" },
  centerY: { justifyContent: "center" },
  spaceBetween: { justifyContent: "space-between" },
  spaceAround: { justifyContent: "space-around" },
  flexEnd: { justifyContent: "flex-end" },
  alignEnd: { alignItems: "flex-end" },
  alignStart: { alignItems: "flex-start" },
  wrap: { flexWrap: "wrap" },

  // Common containers
  container: { flex: 1 },
  scrollView: { flex: 1 },

  // Full screen loading/error states
  fullCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});

// ============================================================================
// TYPOGRAPHY STYLES
// ============================================================================

export const typography = StyleSheet.create({
  // Headings — IBM Plex Serif (display face, authoritative)
  h1: {
    fontSize: fontSize["3xl"],
    ...sf.heavy,
    lineHeight: fontSize["3xl"] * 1.2,
  },
  h2: {
    fontSize: fontSize["2xl"],
    ...sf.heavy,
    lineHeight: fontSize["2xl"] * 1.2,
  },
  h3: {
    fontSize: fontSize.xl,
    ...sf.bold,
    lineHeight: fontSize.xl * 1.3,
  },
  h4: {
    fontSize: fontSize.lg,
    ...sf.bold,
    lineHeight: fontSize.lg * 1.3,
  },

  // Body text — Albert Sans (clean, legible)
  body: {
    fontSize: fontSize.lg, // 18px per brand spec
    ...sf.regular,
    lineHeight: fontSize.lg * 1.5,
  },
  bodySmall: {
    fontSize: fontSize.base, // 16px — UI / small labels
    ...sf.medium,
    lineHeight: fontSize.base * 1.4,
  },
  caption: {
    fontSize: fontSize.sm, // 14px — timestamps, badges, metadata
    ...sf.medium,
    lineHeight: fontSize.sm * 1.4,
  },
  micro: {
    fontSize: fontSize.xs, // 12px — fine print
    ...sf.medium,
    lineHeight: fontSize.xs * 1.4,
  },

  // Text style modifiers
  bold: { ...sf.bold },
  semibold: { ...sf.semibold },
  medium: { ...sf.medium },
  italic: { fontStyle: "italic" as const },
  uppercase: { textTransform: "uppercase" as const, letterSpacing: 0.5 },
  center: { textAlign: "center" as const },
});

// ============================================================================
// CARD STYLES
// ============================================================================

export const cards = StyleSheet.create({
  // Base card
  base: {
    borderRadius: rd.xl,
    padding: sp[5],
  },

  // Card with border (modern style)
  bordered: {
    borderRadius: rd.xl,
    borderWidth: 2,
    padding: sp[5],
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },

  // Content card (for articles, etc.)
  content: {
    borderRadius: rd.lg,
    borderWidth: 2,
    padding: sp[5],
  },

  // Elevated card with heavy shadow
  elevated: {
    borderRadius: rd.xl,
    padding: sp[6],
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
});

// ============================================================================
// HEADER STYLES
// ============================================================================

export const headers = StyleSheet.create({
  container: {
    paddingHorizontal: sp[5],
    paddingBottom: sp[5],
  },
  title: {
    fontSize: fontSize["2xl"],
    fontWeight: fontWeight.bold,
    marginBottom: sp[4],
  },
  withBorder: {
    borderBottomWidth: 1,
  },
});

// ============================================================================
// INPUT STYLES
// ============================================================================

export const inputs = StyleSheet.create({
  search: {
    borderWidth: 1,
    borderRadius: rd.lg,
    paddingHorizontal: sp[4],
    paddingVertical: sp[3],
    fontSize: fontSize.base,
  },
  text: {
    borderWidth: 1,
    borderRadius: rd.md,
    paddingHorizontal: sp[4],
    paddingVertical: sp[3],
    fontSize: fontSize.base,
  },
});

// ============================================================================
// BUTTON STYLES (for custom buttons, use Button from @acme/ui for standard)
// ============================================================================

export const buttons = StyleSheet.create({
  // Tab button base
  tab: {
    paddingHorizontal: sp[3],
    paddingVertical: sp[1] + 2,
    borderRadius: rd.md,
  },
  tabText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },

  // Floating action button
  floating: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  floatingLarge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
});

// ============================================================================
// BADGE STYLES
// ============================================================================

export const badges = StyleSheet.create({
  base: {
    alignSelf: "flex-start",
    paddingHorizontal: sp[3],
    paddingVertical: sp[1],
    borderRadius: rd.sm,
  },
  text: {
    color: colors.white,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.5,
  },
});

// ============================================================================
// SETTINGS SCREEN STYLES
// ============================================================================

export const settings = StyleSheet.create({
  section: {
    marginTop: sp[8],
  },
  sectionTitle: {
    marginHorizontal: sp[5],
    marginBottom: sp[3],
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  sectionContent: {
    borderBottomWidth: 1,
    borderTopWidth: 1,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    paddingHorizontal: sp[5],
    paddingVertical: sp[4],
  },
  itemTextContainer: {
    flex: 1,
  },
  itemTitle: {
    marginBottom: sp[1],
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
  },
  itemSubtitle: {
    fontSize: fontSize.sm,
    lineHeight: sp[5],
  },
  chevron: {
    marginLeft: sp[3],
    fontSize: fontSize.xl,
  },
});

// ============================================================================
// ACTION BUTTON STYLES (like/comment/share)
// ============================================================================

export const actions = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "flex-end",
  },
  button: {
    marginBottom: sp[4],
    alignItems: "center",
    backgroundColor: "transparent",
  },
  icon: {
    marginBottom: sp[1],
    fontSize: fontSize["2xl"],
  },
  text: {
    textAlign: "center",
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
});

// ============================================================================
// MARKDOWN STYLES GENERATOR
// ============================================================================

export function getMarkdownStyles(theme: Theme) {
  return {
    body: {
      fontSize: fontSize.base,
      lineHeight: sp[6],
      color: theme.foreground,
    },
    heading1: {
      fontSize: fontSize["2xl"],
      fontWeight: fontWeight.bold,
      marginBottom: sp[4],
      color: theme.foreground,
    },
    heading2: {
      fontSize: fontSize.xl,
      fontWeight: fontWeight.bold,
      marginBottom: sp[3],
      color: theme.foreground,
    },
    heading3: {
      fontSize: fontSize.lg,
      fontWeight: fontWeight.semibold,
      marginBottom: sp[2],
      color: theme.foreground,
    },
    paragraph: {
      marginBottom: sp[4],
    },
    listItem: {
      marginBottom: sp[2],
    },
    strong: {
      fontWeight: fontWeight.bold,
    },
    em: {
      fontStyle: "italic" as const,
    },
    link: {
      color: theme.accent,
      textDecorationLine: "underline" as const,
    },
    blockquote: {
      backgroundColor: theme.muted,
      borderLeftWidth: 4,
      borderLeftColor: theme.accent,
      paddingLeft: sp[4],
      paddingVertical: sp[2],
      marginVertical: sp[3],
    },
    code_inline: {
      backgroundColor: theme.muted,
      color: theme.foreground,
      paddingHorizontal: sp[2],
      paddingVertical: sp[1],
      borderRadius: rd.sm,
      fontFamily: "monospace",
    },
    code_block: {
      backgroundColor: theme.muted,
      color: theme.foreground,
      padding: sp[4],
      borderRadius: rd.md,
      marginVertical: sp[3],
      fontFamily: "monospace",
    },
  };
}

// ============================================================================
// TYPE BADGE COLORS (for bills, orders, cases)
// ============================================================================

export const typeBadgeColors = {
  bill: colors.bill,
  order: colors.executive,
  case: colors.case,
  general: colors.general,
} as const;

const backendTypeMap: Record<string, keyof typeof typeBadgeColors> = {
  bill: "bill",
  government_content: "order",
  court_case: "case",
  general: "general",
};

export function getTypeBadgeColor(type: string, fallback?: string): string {
  const normalized = Object.hasOwn(backendTypeMap, type)
    ? backendTypeMap[type]
    : type;
  if (normalized !== undefined && Object.hasOwn(typeBadgeColors, normalized)) {
    return typeBadgeColors[normalized as keyof typeof typeBadgeColors];
  }
  return fallback ?? typeBadgeColors.general;
}

// ============================================================================
// COMBINED STYLES HELPERS - For building complete screen styles
// ============================================================================

/** Create themed styles for a screen header */
export function createHeaderStyles(theme: Theme, insetTop: number) {
  return {
    container: {
      backgroundColor: theme.background,
      paddingHorizontal: sp[5],
      paddingBottom: sp[5],
      paddingTop: insetTop + 20,
    },
    title: {
      fontSize: fontSize["2xl"],
      fontWeight: fontWeight.bold,
      color: theme.foreground,
      marginBottom: sp[4],
    },
  };
}

/** Create themed styles for search input */
export function createSearchStyles(theme: Theme) {
  return {
    backgroundColor: theme.input,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: rd.lg,
    paddingHorizontal: sp[4],
    paddingVertical: sp[3],
    fontSize: fontSize.base,
    color: theme.foreground,
  };
}

/** Create themed styles for tab container */
export function createTabContainerStyles(theme: Theme) {
  return {
    flexDirection: "row" as const,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
    backgroundColor: theme.background,
    paddingHorizontal: sp[5],
    paddingVertical: sp[3],
    gap: sp[2],
  };
}

/** Get shadow styles based on theme */
export function getShadow(size: "sm" | "md" | "lg", isDark: boolean) {
  return isDark ? shadows.dark[size] : shadows.light[size];
}
