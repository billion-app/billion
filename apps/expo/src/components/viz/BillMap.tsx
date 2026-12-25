/**
 * Where a bill applies: its state, or the whole country, shaded on Apple Maps.
 * Where Apple Maps isn't there, a drawn map of dots says the same.
 */
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import Svg, { G, Path } from "react-native-svg";

import type { ContentJurisdiction } from "~/utils/jurisdiction";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { isStateJurisdiction, jurisdictionText } from "~/utils/jurisdiction";
import {
  ALASKA,
  dotsIn,
  HAWAII,
  MAINLAND,
  pathOf,
  STATES,
} from "~/utils/us-outline";
import { PlaceMap } from "../../../modules/place-map/src";

const LIT = P.spark;
const UNLIT = "rgba(255,255,255,0.22)";
const DOT = 0.8;
const GAP = 1.3;
/** Alaska and Hawaii are moved under the Southwest, as printed maps do. */
const ALASKA_AT = "translate(10.5 29) scale(0.3)";
const HAWAII_AT = "translate(41 -3)";

export function BillMap({ jurisdiction }: { jurisdiction?: string | null }) {
  const { t, language } = useAppTranslation();
  const place = (jurisdiction ?? "federal") as ContentJurisdiction;
  const state = isStateJurisdiction(place) ? place : null;
  const known = state ? state in STATES : place === "federal";

  const mainland = useMemo(() => dotsIn(MAINLAND, GAP), []);

  if (!known) return null;
  const name = jurisdictionText(place, language).name;
  const sentence = state
    ? t("billMap.state", { place: name })
    : t("billMap.federal");
  const country = state ? UNLIT : LIT;

  return (
    <View
      style={s.wrap}
      accessible
      accessibilityLabel={`${t("billMap.title")}. ${sentence}`}
      testID={`bill-map-${place}`}
    >
      <Text style={s.title} maxFontSizeMultiplier={1.4}>
        {t("billMap.title")}
      </Text>
      <Text style={s.sentence} maxFontSizeMultiplier={1.5}>
        {sentence}
      </Text>
      {PlaceMap ? (
        <PlaceMap
          style={s.apple}
          rings={state ? [STATES[state]] : [MAINLAND, ALASKA, ...HAWAII]}
          framed={1}
        />
      ) : (
        <Animated.View
          style={s.map}
          entering={FadeIn.duration(500).reduceMotion(ReduceMotion.System)}
        >
          <Svg width="100%" height="100%" viewBox="-1 -1 49 30">
            <Path
              d={mainland}
              stroke={country}
              strokeWidth={DOT}
              strokeLinecap="round"
              fill="none"
            />
            <G transform={ALASKA_AT}>
              <Path d={pathOf(ALASKA)} fill={country} />
            </G>
            <G transform={HAWAII_AT}>
              {HAWAII.map((island, i) => (
                <Path key={i} d={pathOf(island)} fill={country} />
              ))}
            </G>
            {state ? (
              <>
                {/* A soft halo, so even a small state is found at once. */}
                <Path
                  d={pathOf(STATES[state])}
                  stroke={LIT}
                  strokeOpacity={0.25}
                  strokeWidth={2.4}
                  strokeLinejoin="round"
                  fill="none"
                />
                <Path
                  d={pathOf(STATES[state])}
                  fill={LIT}
                  stroke={LIT}
                  strokeWidth={0.4}
                  strokeLinejoin="round"
                />
              </>
            ) : null}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 4, paddingVertical: 24 },
  title: { ...sf.heavy, fontSize: 22, color: P.inkOnNight },
  sentence: { ...sf.medium, fontSize: 17, lineHeight: 23, color: P.quiet },
  map: { width: "100%", aspectRatio: 49 / 30, marginTop: 16 },
  apple: {
    width: "100%",
    aspectRatio: 4 / 3,
    marginTop: 16,
    borderRadius: 20,
    overflow: "hidden",
  },
});
