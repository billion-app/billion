import type { LayoutChangeEvent } from "react-native";
import { useState } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { DigestPalette as P } from "~/styles";
import { inkNoise, inkStroke } from "~/utils/ink";

const NO = "#EDEDED";

/** One stroke shared out between Yes, from the left, and No. */
export function CountStroke({ yes, seed }: { yes: number; seed: string }) {
  const [width, setWidth] = useState(0);
  const noise = inkNoise(`count-${seed}`);
  // Leave room for the round ends and the gap between the sides.
  const split = 5 + (Math.max(0, Math.min(100, yes)) / 100) * (width - 10);
  return (
    <View
      style={{ height: 14, alignSelf: "stretch" }}
      onLayout={(event: LayoutChangeEvent) =>
        setWidth(event.nativeEvent.layout.width)
      }
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {width > 0 ? (
        <Svg width={width} height={14}>
          {split - 6 > 5 ? (
            <Path
              d={inkStroke({ x: 5, y: 7 }, { x: split - 6, y: 7 }, noise, 3)}
              stroke={P.spark}
              strokeOpacity={yes >= 50 ? 1 : 0.35}
              strokeWidth={8}
              strokeLinecap="round"
              fill="none"
            />
          ) : null}
          {width - 5 > split + 6 ? (
            <Path
              d={inkStroke(
                { x: split + 6, y: 7 },
                { x: width - 5, y: 7 },
                noise,
                3,
              )}
              stroke={NO}
              strokeOpacity={yes > 50 ? 0.3 : 1}
              strokeWidth={8}
              strokeLinecap="round"
              fill="none"
            />
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}
