/**
 * Which Apple symbol stands for each design-language name, and the colour its
 * badge takes. Filled forms are preferred: they read at a glance.
 *
 * Colours group icons by what they do. None of them is blue, and none stands
 * for a party or a side of a debate.
 */
import type { SymbolViewProps } from "expo-symbols";

import type { DrawnIconName } from "./icon-glyphs";
import { accent } from "~/design/accent";

type SFName = Extract<SymbolViewProps["name"], string>;

export const SYMBOLS: Record<DrawnIconName, SFName> = {
  bus: "bus.fill",
  roadworks: "wrench.and.screwdriver.fill",
  search: "magnifyingglass",
  home: "house.fill",
  feed: "newspaper.fill",
  layers: "square.stack.3d.up.fill",
  settings: "gearshape.fill",
  bookmark: "bookmark",
  bookmarkFill: "bookmark.fill",
  share: "square.and.arrow.up",
  chevR: "chevron.right",
  chevL: "chevron.left",
  chevD: "chevron.down",
  external: "arrow.up.right.square",
  close: "xmark",
  check: "checkmark",
  pin: "mappin.and.ellipse",
  calendar: "calendar",
  scale: "building.columns.fill",
  user: "person.fill",
  accessibility: "accessibility",
  sliders: "slider.horizontal.3",
  shield: "checkmark.shield.fill",
  help: "questionmark.circle.fill",
  message: "message.fill",
  debate: "bubble.left.and.bubble.right.fill",
  info: "info.circle.fill",
  alert: "exclamationmark.triangle.fill",
  mail: "envelope.fill",
  inbox: "tray.full.fill",
  lock: "lock.fill",
  block: "nosign",
  doc: "doc.text.fill",
  trash: "trash.fill",
  undo: "arrow.uturn.backward",
  plus: "plus",
  bell: "bell.fill",
  clock: "clock.fill",
  filter: "line.3.horizontal.decrease",
  flag: "flag.fill",
  globe: "globe",
  palette: "paintpalette.fill",
  vote: "checkmark.rectangle.stack.fill",
  edit: "pencil",
  heart: "heart.fill",
  download: "arrow.down.to.line",
  sparkle: "sparkles",
  arrowUp: "arrow.up",
  arrowDown: "arrow.down",
  arrowRight: "arrow.right",
  minusCircle: "minus.circle.fill",
  minus: "minus",
  quote: "quote.opening",
  book: "book.fill",
  users: "person.2.fill",
  mic: "mic.fill",
  headphones: "headphones",
  play: "play.fill",
  pause: "pause.fill",
  stop: "stop.fill",
  image: "photo.fill",
  link: "link",
  cpu: "cpu.fill",
  trendingUp: "chart.line.uptrend.xyaxis",
  zap: "bolt.fill",
  activity: "waveform.path.ecg",
};

/** Glyphs that sit inside a badge: no circle or box of their own. */
export const BADGE_SYMBOLS: Partial<Record<DrawnIconName, SFName>> = {
  help: "questionmark",
  info: "info",
  alert: "exclamationmark",
  external: "arrow.up.right",
  minusCircle: "minus",
  shield: "checkmark.shield.fill",
  vote: "checkmark",
};

const GOLD = accent.badge;
const GREEN = "#30D158";
const ORANGE = "#FF9F0A";
const RED = "#FF453A";
const BROWN = "#A2845E";
const PINK = "#FF375F";
const GRAY = "#666666";

export const BADGE_COLORS: Partial<Record<DrawnIconName, string>> = {
  mail: GOLD,
  pin: RED,
  calendar: RED,
  inbox: PINK,
  shield: GREEN,
  accessibility: BROWN,
  edit: ORANGE,
  help: PINK,
  vote: GREEN,
  clock: ORANGE,
  doc: BROWN,
  globe: PINK,
  palette: GOLD,
  users: GREEN,
  user: BROWN,
  bookmark: ORANGE,
  bookmarkFill: ORANGE,
  bell: RED,
  message: GREEN,
  info: BROWN,
  settings: GRAY,
  undo: GRAY,
  flag: ORANGE,
  book: ORANGE,
  trash: RED,
  lock: GRAY,
  block: RED,
  layers: PINK,
  link: BROWN,
  scale: PINK,
  search: BROWN,
  check: GREEN,
  bus: GREEN,
  roadworks: ORANGE,
  image: PINK,
  headphones: PINK,
  mic: ORANGE,
  feed: BROWN,
  home: ORANGE,
  heart: RED,
  download: BROWN,
  sparkle: PINK,
  filter: PINK,
  sliders: ORANGE,
  external: BROWN,
};
