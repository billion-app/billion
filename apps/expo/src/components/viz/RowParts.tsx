/**
 * The two drawn pieces of a story row, shared so Home and Browse stay alike: a
 * picture laid down by hand, and the road to law with its words.
 */
import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { StyleSheet, Text, View } from "react-native";

import { progressWords } from "~/components/digest/BillProgressRail";
import { InkTrail } from "~/components/viz/Ink";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestRadii, DigestPalette as P, sf } from "~/styles";
import { inkTilt } from "~/utils/ink";
import { lawJourney } from "~/utils/law-journey";

/** A print with a paper edge, set slightly askew. The picture fills it. */
export function PaperPrint({
  seed,
  style,
  testID,
  children,
}: {
  seed: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <View
      style={[
        s.print,
        { transform: [{ rotate: `${inkTilt(seed)}deg` }] },
        style,
      ]}
      testID={testID}
    >
      <View style={s.picture}>{children}</View>
    </View>
  );
}

/** Where a bill stands: the drawn road, then the same fact in words. */
export function RoadToLaw({
  status,
  jurisdiction,
  seed,
  when,
}: {
  status: string;
  jurisdiction?: string | null;
  seed: string;
  /** How long ago it last moved. */
  when?: string;
}) {
  const { t } = useAppTranslation();
  const { stops, outcome } = lawJourney(status, jurisdiction);
  return (
    <View style={s.road}>
      <InkTrail stops={stops} outcome={outcome} seed={seed} />
      <Text style={s.when} maxFontSizeMultiplier={1.4}>
        <Text style={[s.words, outcome === "vetoed" && s.vetoed]}>
          {progressWords(status, jurisdiction, t)}
        </Text>
        {when ? ` · ${when}` : null}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  print: {
    alignSelf: "flex-start",
    width: 88,
    height: 108,
    padding: 3,
    borderRadius: DigestRadii.coverArt,
    backgroundColor: "#E9E0CC",
    marginLeft: 2,
    marginTop: 2,
  },
  picture: {
    flex: 1,
    borderRadius: DigestRadii.coverArt - 3,
    overflow: "hidden",
    backgroundColor: P.stone,
  },
  road: { gap: 3 },
  when: { ...sf.medium, fontSize: 13, lineHeight: 18, color: P.quiet },
  words: { ...sf.semibold, color: "#E5E5E5" },
  vetoed: { color: "#FF9F99" },
});
