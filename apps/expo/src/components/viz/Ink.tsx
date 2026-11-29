/**
 * The hand-drawn marks of a list: the road a bill travels and the line between
 * two records. Both are decoration or repeat words beside them, so screen
 * readers skip them.
 */
import { useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import type { JourneyStop, LawJourney } from "~/utils/law-journey";
import { DigestSpace, DigestPalette as P, stoppedColor } from "~/styles";
import { inkBlob, inkLine, inkNoise, inkStroke } from "~/utils/ink";

const STEP = 26;
const DOT = 5.5;
// Room for the first dot, lined up with the words below, and for the seal.
const LEAD = 7;
const TAIL = 12;
const HEIGHT = 24;
const AHEAD = "rgba(255,255,255,0.36)";

/**
 * A dot for each step toward law, joined by one pen line: solid and gold as far
 * as the bill has come, dotted after that. A finished road ends in a seal.
 */
export function InkTrail({
  stops,
  outcome,
  seed,
  tone = P.spark,
}: {
  stops: readonly JourneyStop[];
  outcome: LawJourney["outcome"];
  seed: string;
  /** The colour of the steps done, when previewing another theme. */
  tone?: string;
}) {
  const noise = inkNoise(seed);
  const points = stops.map((_, index) => ({
    x: LEAD + index * STEP,
    y: HEIGHT / 2 + noise() * 1.5,
  }));
  const width = LEAD + TAIL + Math.max(0, stops.length - 1) * STEP;

  return (
    <View accessibilityElementsHidden importantForAccessibility="no">
      <Svg width={width} height={HEIGHT}>
        {stops.slice(1).map((stop, index) => {
          const from = points[index];
          const to = points[index + 1];
          if (!from || !to) return null;
          const walked = stop.state === "cleared";
          return (
            <Path
              key={stop.id}
              d={inkStroke(from, to, noise, 3)}
              stroke={walked ? tone : AHEAD}
              strokeWidth={walked ? 2.6 : 1.6}
              strokeDasharray={walked ? undefined : "1 5"}
              strokeLinecap="round"
              fill="none"
            />
          );
        })}
        {stops.map((stop, index) => {
          const point = points[index];
          if (!point) return null;
          const { x, y } = point;
          if (stop.state === "stopped") {
            return (
              <Path
                key={stop.id}
                d={
                  inkStroke(
                    { x: x - 5, y: y - 5 },
                    { x: x + 5, y: y + 5 },
                    noise,
                  ) +
                  inkStroke(
                    { x: x + 5, y: y - 5 },
                    { x: x - 5, y: y + 5 },
                    noise,
                  )
                }
                stroke={stoppedColor}
                strokeWidth={2.8}
                strokeLinecap="round"
                fill="none"
              />
            );
          }
          const sealed = outcome === "enacted" && index === stops.length - 1;
          const done = stop.state === "cleared";
          return (
            <Path
              key={stop.id}
              d={inkBlob(point, sealed ? 9 : DOT, noise)}
              fill={done ? tone : P.canvas}
              stroke={
                done ? tone : stop.state === "next" ? P.inkOnNight : AHEAD
              }
              strokeWidth={1.8}
            />
          );
        })}
        {outcome === "enacted" && points.length > 0 ? (
          <Path
            d={tick(points[points.length - 1] ?? { x: 0, y: 0 })}
            stroke={P.canvas}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ) : null}
      </Svg>
    </View>
  );
}

function tick({ x, y }: { x: number; y: number }) {
  return `M${x - 4} ${y + 0.4}L${x - 1.2} ${y + 3.2}L${x + 4.2} ${y - 3}`;
}

/** A pencil line between two records. */
export function InkRule({
  seed,
  flush,
  pad = DigestSpace.screenPadX,
}: {
  seed: string;
  /** The list around it already has the page margin. */
  flush?: boolean;
  /** The page margin the rule fits between, when it is not the screen's 20. */
  pad?: number;
}) {
  const { width: screen } = useWindowDimensions();
  const width = screen - pad * 2;
  return (
    <View
      style={{ marginHorizontal: flush ? 0 : pad }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={width} height={6}>
        <Path
          d={inkLine(width, 3, inkNoise(seed))}
          stroke="rgba(255,255,255,0.2)"
          strokeWidth={1.2}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}
