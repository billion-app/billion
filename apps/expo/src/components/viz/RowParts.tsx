/**
 * The pieces of a story row, shared so Home, Browse and Saved stay alike: the
 * frame, a picture laid down by hand, and the road to law with its words.
 */
import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { progressWords } from "~/components/digest/BillProgressRail";
import { Icon } from "~/components/ui/Icon";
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

/**
 * The frame every story row shares: a picture on the left, words on the right,
 * and where the record stands at the foot beside its bookmark. The bookmark is
 * the pressable body's sibling, so a screen reader never meets a button inside
 * a button.
 */
export function StoryRow({
  picture,
  kicker,
  title,
  titleLanguage,
  below,
  standing,
  save,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: {
  picture: ReactNode;
  kicker?: string;
  title: string;
  /** Source text stays tagged with its own language for VoiceOver. */
  titleLanguage?: "en";
  below?: ReactNode;
  standing?: ReactNode;
  save?: { saved: boolean; onToggle: () => void; label: string };
  onPress?: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  testID: string;
}) {
  return (
    <View style={s.row}>
      <TouchableOpacity
        style={s.body}
        onPress={onPress}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        testID={testID}
      >
        {picture}
        <View style={s.copy}>
          <View style={s.copyWords}>
            {kicker ? (
              <Text style={s.kicker} testID={`${testID}-badge`}>
                {kicker}
              </Text>
            ) : null}
            <Text
              style={s.title}
              numberOfLines={5}
              accessibilityLanguage={titleLanguage}
              testID={`${testID}-title`}
            >
              {title}
            </Text>
            {below}
          </View>
          <View style={s.foot}>
            <View style={s.standing}>{standing}</View>
            {save ? <View style={s.bookmarkSlot} /> : null}
          </View>
        </View>
      </TouchableOpacity>
      {save ? (
        <TouchableOpacity
          onPress={save.onToggle}
          hitSlop={12}
          style={s.bookmark}
          accessibilityRole="button"
          accessibilityLabel={save.label}
          accessibilityState={{ selected: save.saved }}
        >
          <Icon
            name={save.saved ? "bookmarkFill" : "bookmark"}
            size={20}
            color={save.saved ? P.inkOnNight : P.quiet}
          />
        </TouchableOpacity>
      ) : null}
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
  row: { paddingVertical: 20 },
  body: { flexDirection: "row", gap: 18 },
  copy: { flex: 1, minWidth: 0, justifyContent: "space-between", gap: 10 },
  copyWords: { gap: 4 },
  kicker: { ...sf.bold, fontSize: 13, color: P.spark },
  title: {
    ...sf.bold,
    fontSize: 18,
    color: P.inkOnNight,
    lineHeight: 23,
    letterSpacing: -0.35,
  },
  foot: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  standing: { flex: 1, minWidth: 0 },
  bookmarkSlot: { width: 24, height: 24 },
  bookmark: { position: "absolute", right: 0, bottom: 20, padding: 2 },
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
