/**
 * Each place's own flag, as a small card. The colours follow the app: blue is
 * shown as charcoal (see `assets/flags/CREDITS.md`).
 */
/* Metro needs require() for bundled assets. */
/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment */
import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";

import type { ContentJurisdiction } from "~/utils/jurisdiction";
import { DigestPalette as P, sf } from "~/styles";
import { JURISDICTIONS } from "~/utils/jurisdiction";

const FLAGS: Partial<Record<ContentJurisdiction, number>> = {
  federal: require("../../../assets/flags/federal.svg"),
  ca: require("../../../assets/flags/ca.svg"),
  ma: require("../../../assets/flags/ma.svg"),
  nc: require("../../../assets/flags/nc.svg"),
  tx: require("../../../assets/flags/tx.svg"),
};

export function PlaceFlag({
  place,
  width,
}: {
  place: ContentJurisdiction;
  width: number;
}) {
  const flag = FLAGS[place];
  return (
    <View
      style={[s.card, { width, height: Math.round(width * 0.64) }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {flag ? (
        <Image
          source={flag}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityLabel=""
        />
      ) : (
        <Text style={s.code} allowFontScaling={false}>
          {JURISDICTIONS[place].code}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    overflow: "hidden",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: P.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.35)",
  },
  code: { ...sf.heavy, fontSize: 20, color: P.inkOnNight },
});
