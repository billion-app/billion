/**
 * What Agree and Disagree are, in pictures: a sheet over the debate before a
 * reader's first Agree or Disagree, and again from the Debates tab.
 *
 * It is drawn inside the app's own view, not presented natively, so it can
 * open while the sign-in sheet is still leaving. iOS drops a native screen
 * presented at that moment.
 */
import type { ReactNode } from "react";
import { useEffect } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  SlideInDown,
  SlideOutDown,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { markDebateHowSeen } from "~/utils/debate-how-seen";
import { useRecordPosition } from "./actions";
import { Glyph } from "./glyphs";
import {
  D,
  DebateSymbol,
  DURATION,
  PressScale,
  SplitMark,
  SYMBOL,
} from "./kit";
import { debateHow, useDebateHow } from "./model/how-sheet";

/** Mounted once, above every screen, in the root layout. */
export function DebateHowHost() {
  const current = useDebateHow();
  const record = useRecordPosition();
  if (!current) return null;
  const close = () => {
    debateHow.close();
    markDebateHowSeen();
    if (current.tap) record(current.tap.postId, current.tap.holds);
  };
  return <DebateHowSheet onDone={close} />;
}

const sheetIn = SlideInDown.duration(DURATION.screen).reduceMotion(
  ReduceMotion.System,
);
const sheetOut = SlideOutDown.duration(DURATION.enter).reduceMotion(
  ReduceMotion.System,
);

function DebateHowSheet({ onDone }: { onDone: () => void }) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onDone();
      return true;
    });
    return () => sub.remove();
  }, [onDone]);

  return (
    <View style={StyleSheet.absoluteFill} testID="debate-how">
      <Animated.View
        entering={FadeIn.duration(DURATION.enter)}
        exiting={FadeOut.duration(DURATION.enter)}
        style={[StyleSheet.absoluteFill, s.backdrop]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDone}
          accessibilityLabel={t("debate.how.ok")}
        />
      </Animated.View>
      <Animated.View
        entering={sheetIn}
        exiting={sheetOut}
        style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
        accessibilityViewIsModal
      >
        <View style={s.mark}>
          <SplitMark />
        </View>
        <Text
          style={s.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.3}
        >
          {t("debate.how.title")}
        </Text>

        <Idea picture={<EitherSide />} text={t("debate.how.eitherSide")} />
        <Idea picture={<Clash />} text={t("debate.how.check")} />
        <Idea picture={<PrivateThumb />} text={t("debate.how.private")} />
        <Idea picture={<MindChanged />} text={t("debate.how.mind")} />

        <PressScale
          style={s.button}
          onPress={onDone}
          accessibilityRole="button"
          testID="debate-how-done"
        >
          <Text style={s.buttonText} maxFontSizeMultiplier={1.4}>
            {t("debate.how.ok")}
          </Text>
        </PressScale>
      </Animated.View>
    </View>
  );
}

function Idea({ picture, text }: { picture: ReactNode; text: string }) {
  return (
    <View style={s.idea}>
      <View
        style={s.picture}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {picture}
      </View>
      <Text style={s.ideaText} maxFontSizeMultiplier={1.5}>
        {text}
      </Text>
    </View>
  );
}

function PrivateThumb() {
  return (
    <View>
      <View style={s.pair}>
        <Glyph name="holdOn" size={24} color={D.text} />
        <Glyph name="rejectOn" size={24} color={D.text} />
      </View>
      <View style={s.lockBadge}>
        <Glyph name="lock" size={13} color={D.text} />
      </View>
    </View>
  );
}

/** Two agrees that can't both stand. */
function Clash() {
  return (
    <View>
      <View style={s.pair}>
        <Glyph name="holdOn" size={24} color={D.text} />
        <Glyph name="holdOn" size={24} color={D.text} />
      </View>
      <View style={[s.lockBadge, { backgroundColor: D.no }]}>
        <Glyph name="bolt" size={13} color={D.text} />
      </View>
    </View>
  );
}

function EitherSide() {
  return (
    <View style={s.pair}>
      {([D.yes, D.no] as const).map((color) => (
        <View key={color} style={[s.sideChip, { backgroundColor: color }]}>
          <Glyph name="holdOn" size={18} color={D.text} />
        </View>
      ))}
    </View>
  );
}

function MindChanged() {
  return (
    <View style={s.mind}>
      <View style={[s.mindHalf, { backgroundColor: D.yes }]} />
      <View style={[s.mindHalf, { backgroundColor: D.no }]} />
      <View style={s.mindSymbol}>
        <DebateSymbol
          name={SYMBOL.mindChanged}
          size={22}
          color={D.text}
          weight="bold"
        />
      </View>
    </View>
  );
}

const PICTURE = 64;

const s = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: D.sheet,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
    paddingHorizontal: 24,
    paddingTop: 24,
    gap: 18,
  },
  mark: { width: 40 },
  title: {
    ...sf.heavy,
    color: D.text,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  idea: { flexDirection: "row", alignItems: "center", gap: 16 },
  picture: {
    width: PICTURE,
    height: PICTURE,
    borderRadius: 18,
    backgroundColor: D.card,
    alignItems: "center",
    justifyContent: "center",
  },
  ideaText: {
    ...sf.semibold,
    flex: 1,
    color: D.text,
    fontSize: 17,
    lineHeight: 23,
  },
  lockBadge: {
    position: "absolute",
    right: -8,
    bottom: -12,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: D.button,
    borderWidth: 2,
    borderColor: D.card,
    alignItems: "center",
    justifyContent: "center",
  },
  pair: { flexDirection: "row", gap: 4 },
  sideChip: {
    width: 26,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  mind: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: "hidden",
    flexDirection: "row",
  },
  mindHalf: { flex: 1 },
  mindSymbol: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    minHeight: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    backgroundColor: D.text,
    marginTop: 6,
  },
  buttonText: { color: "#000000", fontSize: 17, fontWeight: "700" },
});
