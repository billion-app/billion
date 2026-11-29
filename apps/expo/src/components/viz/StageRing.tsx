import type { PropsWithChildren } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import type { JourneyStop } from "~/utils/law-journey";
import { accentAlpha } from "~/design/accent";
import { DigestPalette as P, stoppedColor } from "~/styles";

const GAP = 6;
const TRACK = accentAlpha(0.2);

/**
 * One arc per legislative step, clockwise from the top. An arc fills only when
 * the status establishes that step, so the ring is a record and not a forecast.
 */
export function StageRing({
  stops,
  size = 76,
  stroke = 6,
  children,
}: PropsWithChildren<{
  stops: JourneyStop[];
  size?: number;
  stroke?: number;
}>) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const arc = circumference / stops.length - GAP;
  const inset = stroke + 4;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={s.fromTop}>
        {stops.map((stop, index) => (
          <Circle
            key={stop.id}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={
              stop.state === "stopped"
                ? stoppedColor
                : stop.state === "cleared"
                  ? P.spark
                  : TRACK
            }
            strokeWidth={stroke}
            strokeDasharray={[arc, circumference - arc]}
            strokeDashoffset={-index * (arc + GAP)}
          />
        ))}
      </Svg>
      <View
        style={[
          s.center,
          {
            top: inset,
            left: inset,
            right: inset,
            bottom: inset,
            borderRadius: (size - inset * 2) / 2,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fromTop: { transform: [{ rotate: "-90deg" }] },
  center: {
    position: "absolute",
    overflow: "hidden",
    backgroundColor: P.card,
    alignItems: "center",
    justifyContent: "center",
  },
});
