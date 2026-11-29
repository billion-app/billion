/**
 * Loading placeholders in the shape of a decision row, so list and home
 * screens don't jump when data arrives.
 */
import { StyleSheet, View } from "react-native";

import { InkRule } from "~/components/viz/Ink";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestRadii, DigestPalette as P } from "~/styles";

export function DecisionCardSkeleton() {
  const { t: tx } = useAppTranslation();

  return (
    <View style={s.row} accessibilityLabel={tx("Loading decisions")}>
      <View style={s.print} />
      <View style={s.copy}>
        <View style={[s.line, s.kicker]} />
        <View style={[s.line, s.titleLine]} />
        <View style={[s.line, s.titleLine]} />
        <View style={[s.line, s.shortLine]} />
      </View>
    </View>
  );
}

export function DecisionListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }, (_, i) => (
        <View key={i}>
          {i > 0 ? <InkRule seed={`skeleton-${i}`} flush /> : null}
          <DecisionCardSkeleton />
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", gap: 18, paddingVertical: 20 },
  print: {
    width: 88,
    height: 108,
    borderRadius: DigestRadii.coverArt,
    backgroundColor: P.card,
  },
  copy: { flex: 1, gap: 9 },
  line: { height: 14, borderRadius: 7, backgroundColor: P.card },
  kicker: { width: "40%", height: 12 },
  titleLine: { width: "94%", height: 16 },
  shortLine: { width: "60%", marginTop: 18 },
});
