/**
 * Trillion's logo: one unbroken gold line, a T inside an open loop. A single
 * weight, so it still reads at the size of a tab icon.
 */
import Svg, { Path } from "react-native-svg";

import { accent } from "~/design/accent";

const LINE =
  "M13 17H29C26 17 22 19 22 23V28C22 33 27 35 31 32C38 27 39 17 33 11C27 5 15 6 10 13C4 21 6 33 14 39C21 44 32 43 39 37";

export function DebatesMark({ size = 30 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        d={LINE}
        fill="none"
        stroke={accent.main}
        strokeWidth={4.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
