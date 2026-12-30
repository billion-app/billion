import Svg, { Path } from "react-native-svg";

import { TONE } from "./theme";

const GLYPHS = {
  back: "M15 4.5 7.5 12l7.5 7.5",
  chevron: "m9 6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  plus: "M12 5v14M5 12h14",
  menu: "M5 8.500h14M5 15.500h9",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.500 4.500",
  heart:
    "M12 20s-7.500-4.600-8.700-9.400C2.500 7.400 4.600 4.800 7.600 4.800c2 0 3.500 1.100 4.400 2.700.9-1.600 2.400-2.700 4.400-2.700 3 0 5.100 2.600 4.300 5.800C19.500 15.400 12 20 12 20Z",
  comment: "M12 4a8 8 0 1 0 4 15l4.500 1-1.200-4.300A8 8 0 0 0 12 4Z",
  send: "M4 5.500c-.5-1 .4-2 1.500-1.500l14 6.800c1.200.6 1.200 1.800 0 2.400l-14 6.800c-1.1.5-2-.5-1.500-1.500L7 12ZM7 12h8",
  star: "m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1.100 5.800L12 16.800l-5.300 2.800 1.100-5.800-4.300-4.100 5.900-.8Z",
  home: "M4 10.500 12 4l8 6.500V20h-5.500v-5.500h-5V20H4Z",
  person:
    "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 20c.5-4 3.400-5.500 7-5.500s6.500 1.500 7 5.500",
  book: "M12 6c-2-1.500-5-1.700-8-1v13c3-.7 6-.5 8 1 2-1.500 5-1.700 8-1V5c-3-.7-6-.5-8 1Zm0 0v13",
};

export function Glyph({
  name,
  size = 24,
  color = TONE.ink,
  fill = "none",
  weight = 1.8,
}: {
  name: keyof typeof GLYPHS;
  size?: number;
  color?: string;
  fill?: string;
  weight?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d={GLYPHS[name]}
        fill={fill}
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
