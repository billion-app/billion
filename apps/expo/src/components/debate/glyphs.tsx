/**
 * The debate's own symbols, drawn on one 24-point grid with one line weight and
 * round ends, so they read as a set.
 */
import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

const LINE = {
  back: "M15 4.5 7.5 12l7.5 7.5",
  go: "m9 4.5 7.5 7.5L9 19.5",
  map: "M9 4.8 3.8 6.7v12.8L9 17.6l6 1.9 5.2-1.9V4.8L15 6.7 9 4.8v12.8M15 6.7v12.8",
  // A round bubble with its tail at the lower right.
  reply: "M20.8 20.8 19.5 16.6a8.8 8.8 0 1 0-2.9 2.9Z",
  thumb:
    "M7.4 10.4h-2.6a1.3 1.3 0 0 0-1.3 1.3v6.9a1.3 1.3 0 0 0 1.3 1.3h2.6m0-9.5 3.5-6.3a1.3 1.3 0 0 1 1.3-.7c1.4.2 2.2 1.4 2 2.8l-.6 3h4.8a2.1 2.1 0 0 1 2.1 2.6l-1.5 6.4a2.2 2.2 0 0 1-2.2 1.7H7.4Z",
  link: "M7 17 17 7M8.5 7H17v8.5",
  close: "M6 6l12 12M18 6 6 18",
  checked: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8.2 12.2l2.6 2.6 5-5.2",
  all: "M4.5 6.5h15M4.5 12h15M4.5 17.5h9",
  crossed:
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4",
  chart: "M5 20V11M12 20V4M19 20v-6",
  poll: "M4 5.5h16M4 12h10M4 18.5h13",
  plus: "M12 5v14M5 12h14",
  down: "m6 9 6 6 6-6",
  box: "M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z",
  up: "m6 15 6-6 6 6",
  compose:
    "M11 4.5H7.5a3.5 3.5 0 0 0-3.5 3.5v8.5A3.5 3.5 0 0 0 7.5 20H16a3.5 3.5 0 0 0 3.5-3.5V13M17.8 3.6a1.9 1.9 0 0 1 2.7 2.7L12.5 14.3l-3.5.8.8-3.5Z",
  belief: "m12 3.5 8.5 8.5-8.5 8.5L3.5 12Z",
  share:
    "M12 3.5v11M8.2 7.2 12 3.5l3.8 3.7M8 10.5H6.5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H16",
  // The reply bubble, thrown: an argument sent at somebody.
  toss: "M14.5 3a7 7 0 1 1-3.6 13L7.8 17l1-3.1A7 7 0 0 1 14.5 3ZM2.5 21.5 6 18M2.5 16.5l2-2M7.5 21.5l2-2",
  read: "M12 6.5C10 5 7 4.6 4 5v13.5c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5Zm0 0V20",
  flip: "M4.5 11a7.5 7.5 0 0 1 12.8-4.3L19.5 9M19.5 4.5V9H15M19.5 13a7.5 7.5 0 0 1-12.8 4.3L4.5 15M4.5 19.5V15H9",
  bookmark: "M6.5 4h11v16.5L12 16.2l-5.5 4.3V4Z",
  home: "M4 10.8 12 4l8 6.8V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7.2Z",
  heart:
    "M12 20s-8.5-4.9-8.5-11A4.6 4.6 0 0 1 12 6.6 4.6 4.6 0 0 1 20.5 9c0 6.1-8.5 11-8.5 11Z",
  search:
    "M10.8 4a6.8 6.8 0 1 0 0 13.6 6.8 6.8 0 0 0 0-13.6ZM15.8 15.8 20.5 20.5",
  menu: "M3.5 8.5h17M3.5 15.5h10",
  // One road that forks: yes, but only if.
  fork: "M12 20.5V13L6 7V4.5M12 13l6-6V4.5M3.5 7 6 4.5 8.5 7M15.5 7 18 4.5 20.5 7",
  bolt: "M13 3 5.5 13.5h6L11 21l7.5-10.5h-6Z",
  inbox:
    "M4 13.5 6.3 5.7A2.3 2.3 0 0 1 8.5 4h7a2.3 2.3 0 0 1 2.2 1.7L20 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4.5Zm0 0h4.6l1.4 2.5h4l1.4-2.5H20",
  flag: "M5.5 20.5V4.5M5.5 5c3-1.6 5.5-1.6 7 0s4 1.6 6.5 0v8.5c-2.5 1.6-5 1.6-6.5 0s-4-1.6-7 0",
  quote:
    "M10 7.5c-3 1-4.8 3.3-4.8 6.5v2.5h4.6v-4.6H7.4M18.8 7.5c-3 1-4.8 3.3-4.8 6.5v2.5h4.6v-4.6h-2.4",
} as const;

export type GlyphName =
  | keyof Omit<typeof LINE, "thumb">
  | "person"
  | "more"
  | "lock"
  | "hold"
  | "holdOn"
  | "reject"
  | "rejectOn"
  | "boxOn";

export function Glyph({
  name,
  size = 20,
  color = "#F4F4F5",
  filled,
}: {
  name: GlyphName;
  size?: number;
  color?: string;
  /** Solid, for the current tab. Only closed shapes read well filled. */
  filled?: boolean;
}) {
  const stroke = {
    stroke: color,
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: filled ? color : "none",
  };

  let drawing;
  if (name === "more")
    drawing = [4.5, 12, 19.5].map((x) => (
      <Circle key={x} cx={x} cy={12} r={1.8} fill={color} />
    ));
  else if (name === "person")
    drawing = (
      <>
        <Circle cx={12} cy={7.8} r={4} {...stroke} />
        <Path d="M4.5 20.5c.5-4 3.5-6.2 7.5-6.2s7 2.2 7.5 6.2" {...stroke} />
      </>
    );
  else if (name === "lock")
    drawing = (
      <>
        <Rect x={5} y={10.5} width={14} height={10} rx={2.5} {...stroke} />
        <Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" {...stroke} />
      </>
    );
  else if (
    name === "hold" ||
    name === "holdOn" ||
    name === "reject" ||
    name === "rejectOn"
  )
    drawing = (
      <Path
        d={LINE.thumb}
        {...stroke}
        fill={name === "holdOn" || name === "rejectOn" ? color : "none"}
        // Disagree is the same hand turned over.
        transform={name.startsWith("reject") ? "rotate(180 12 12)" : undefined}
      />
    );
  else if (name === "boxOn")
    // Filled, with the tick cut out in black.
    drawing = (
      <>
        <Path d={LINE.box} {...stroke} fill={color} />
        <Path d="m8 12.4 2.8 2.8L16.2 9" {...stroke} stroke="#000000" />
      </>
    );
  else drawing = <Path d={LINE[name]} {...stroke} />;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {drawing}
      </Svg>
    </View>
  );
}
