/**
 * A bill's ring, opened up. Each band is one step on the way to law: pull it
 * away from the picture and it says its name, where the bill stands on it and
 * what the step means.
 */
import type { ReactNode } from "react";
import type { SharedValue } from "react-native-reanimated";
import { useRef, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Path, Text as SvgText, TextPath } from "react-native-svg";
import { BlurView } from "expo-blur";

import type { JourneyStop, StopState } from "~/utils/law-journey";
import type { Ring } from "~/utils/ring-geometry";
import { Glass } from "~/components/ui/Glass";
import { Icon } from "~/components/ui/Icon";
import { PrimaryButton } from "~/components/ui/primitives";
import { accentAlpha } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf, stoppedColor } from "~/styles";
import { lawJourney } from "~/utils/law-journey";
import {
  bandAt,
  bandPath,
  gripPath,
  labelPath,
  midAngle,
  outward,
  pointAt,
  pulledBy,
  ringFor,
} from "~/utils/ring-geometry";

const PAINT: Record<StopState, { band: string; word: string; note: string }> = {
  cleared: { band: P.spark, word: "#000000", note: P.spark },
  next: { band: accentAlpha(0.45), word: "#FFFFFF", note: P.spark },
  ahead: { band: accentAlpha(0.2), word: "#FFFFFF", note: P.quiet },
  stopped: { band: stoppedColor, word: "#FFFFFF", note: stoppedColor },
};

const STATE_WORDS = {
  cleared: "journey.cleared",
  next: "journey.next",
  ahead: "journey.notYet",
  stopped: "journey.vetoed",
} as const;

const SPRING = { damping: 15, stiffness: 190, mass: 0.7 };
const LABEL_SIZE = 15;

function Band({
  ring,
  index,
  count,
  stop,
  out,
  offset,
  label,
}: {
  ring: Ring;
  index: number;
  count: number;
  stop: JourneyStop;
  out: boolean;
  offset: SharedValue<number>;
  label: string;
}) {
  const way = outward(index, count);
  const paint = PAINT[stop.state];
  const move = useAnimatedStyle(() => ({
    transform: [
      { translateX: way.x * offset.value },
      { translateY: way.y * offset.value },
    ],
  }));
  const track = `band-label-${index}`;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, move]}>
      <Svg width={ring.size} height={ring.size}>
        <Defs>
          <Path id={track} d={labelPath(ring, index, count, LABEL_SIZE)} />
        </Defs>
        <Path
          d={bandPath(ring, index, count)}
          fill="none"
          stroke={paint.band}
          strokeWidth={ring.width}
        />
        {out ? null : (
          // A grip: it shows the band can be taken hold of.
          <Path
            d={gripPath(ring, index, count)}
            fill="none"
            stroke={paint.word}
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray="0.1 11"
            opacity={0.6}
          />
        )}
        {out ? (
          <SvgText
            fill={paint.word}
            fontSize={LABEL_SIZE}
            fontWeight="800"
            textAnchor="middle"
          >
            <TextPath href={`#${track}`} startOffset="50%">
              {label}
            </TextPath>
          </SvgText>
        ) : null}
      </Svg>
    </Animated.View>
  );
}

export function RingExplorer({
  title,
  name,
  status,
  jurisdiction,
  art,
  onClose,
  onRead,
}: {
  title: string;
  /** The short number printed under the small ring. */
  name: string;
  status: string;
  jurisdiction?: string | null;
  /** The record's picture, sized to fill its frame. */
  art: ReactNode;
  onClose: () => void;
  onRead: () => void;
}) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ring = ringFor(Math.min(width - 12, 400));
  const { stops, cleared, outcome } = lawJourney(status, jurisdiction);
  /** The answer a reader came for, before any step is pulled out. */
  const answer =
    outcome === "enacted"
      ? t("journey.isLaw")
      : outcome === "vetoed"
        ? t("ring.vetoed")
        : outcome === "ended"
          ? t("ring.stopped")
          : t("ring.left", { count: stops.length - cleared });
  const [pulled, setPulled] = useState<number | null>(null);

  const first = useSharedValue(0);
  const second = useSharedValue(0);
  const third = useSharedValue(0);
  const fourth = useSharedValue(0);
  const offsets = [first, second, third, fourth];
  /**
   * The band under the finger. How far it has come is kept here too: a shared
   * value read straight back on this thread can still hold the old number.
   */
  const held = useRef<{ index: number; start: number; at: number } | null>(
    null,
  );

  /** Leaves one band out, or none, and sends the rest home. */
  const settle = (next: number | null) => {
    offsets.forEach((offset, index) => {
      offset.value = withSpring(index === next ? ring.pull : 0, SPRING);
    });
    setPulled(next);
  };
  const toggle = (index: number) => settle(index === pulled ? null : index);

  /** Names a band that has come free while it is still being held. */
  const free = (keep: number) => {
    offsets.forEach((offset, index) => {
      if (index !== keep) offset.value = withSpring(0, SPRING);
    });
    setPulled(keep);
  };

  // Gesture callbacks capture what exists when they are made, so everything
  // they call is declared above them.
  const drag = Gesture.Pan()
    .runOnJS(true)
    .minDistance(6)
    .onBegin((event) => {
      const index = bandAt(ring, event.x, event.y, stops.length);
      const start = index === pulled ? ring.pull : 0;
      held.current = index === null ? null : { index, start, at: start };
    })
    .onUpdate((event) => {
      const band = held.current;
      const offset = band && offsets[band.index];
      if (!band || !offset) return;
      band.at = pulledBy(
        ring,
        band.start,
        { x: event.translationX, y: event.translationY },
        band.index,
        stops.length,
      );
      offset.value = band.at;
      // The words arrive as the band comes free, not when it is let go.
      if (band.at > ring.pull * 0.5 && pulled !== band.index) free(band.index);
    })
    .onEnd(() => {
      const band = held.current;
      if (!band) return;
      settle(band.at > ring.pull * 0.45 ? band.index : null);
    });
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((event) => {
      const index = bandAt(ring, event.x, event.y, stops.length);
      if (index !== null) toggle(index);
    });

  const frame = ring.size / 2 - ring.radius + ring.width / 2 + 12;
  const stop = pulled === null ? undefined : stops[pulled];

  return (
    <Modal
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={s.root}>
        <BlurView
          intensity={60}
          tint="systemChromeMaterialDark"
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, s.shade]} />
        <View
          style={[s.page, { paddingTop: insets.top + 4 }]}
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
        >
          <View style={s.bar}>
            <Text style={s.name} maxFontSizeMultiplier={1.3}>
              {name}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t("ring.close")}
              hitSlop={6}
            >
              <Glass style={s.close}>
                <Icon name="close" size={18} color={P.inkOnNight} />
              </Glass>
            </TouchableOpacity>
          </View>
          <ScrollView
            contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
            showsVerticalScrollIndicator={false}
            alwaysBounceVertical={false}
          >
            <Text
              style={s.title}
              numberOfLines={3}
              maxFontSizeMultiplier={1.3}
              accessibilityRole="header"
            >
              {title}
            </Text>

            <GestureDetector gesture={Gesture.Exclusive(drag, tap)}>
              <View
                collapsable={false}
                style={[s.ring, { width: ring.size, height: ring.size }]}
              >
                <View
                  style={[
                    s.art,
                    {
                      top: frame,
                      left: frame,
                      width: ring.size - frame * 2,
                      height: ring.size - frame * 2,
                      borderRadius: ring.size / 2 - frame,
                    },
                  ]}
                  pointerEvents="none"
                >
                  {art}
                </View>
                {stops.map((each, index) => {
                  const offset = offsets[index];
                  return offset ? (
                    <Band
                      key={each.id}
                      ring={ring}
                      index={index}
                      count={stops.length}
                      stop={each}
                      out={pulled === index}
                      offset={offset}
                      label={t(`homeVisual.stage.${each.words}`)}
                    />
                  ) : null;
                })}
                {/* One target per band for screen readers, which cannot drag. */}
                {stops.map((each, index) => {
                  const at = pointAt(ring, midAngle(index, stops.length));
                  return (
                    <View
                      key={each.id}
                      pointerEvents="none"
                      style={[s.target, { left: at.x - 32, top: at.y - 32 }]}
                      accessible
                      accessibilityRole="button"
                      accessibilityLabel={`${t(`ring.title.${each.words}`)}. ${t(STATE_WORDS[each.state])}`}
                      accessibilityState={{ expanded: pulled === index }}
                      onAccessibilityTap={() => toggle(index)}
                    />
                  );
                })}
              </View>
            </GestureDetector>

            <View style={s.words} accessibilityLiveRegion="polite">
              {stop && pulled !== null ? (
                <>
                  <Text style={[s.note, { color: PAINT[stop.state].note }]}>
                    {t("ring.stepOf", {
                      step: pulled + 1,
                      total: stops.length,
                    })}
                    {" · "}
                    {t(STATE_WORDS[stop.state])}
                  </Text>
                  <Text style={s.heading}>{t(`ring.title.${stop.words}`)}</Text>
                  <Text style={s.means}>{t(`ring.means.${stop.words}`)}</Text>
                </>
              ) : (
                <>
                  <Text style={s.heading}>{answer}</Text>
                  <Text style={s.means}>{t("ring.hint")}</Text>
                </>
              )}
            </View>

            <View style={s.read}>
              <PrimaryButton label={t("ring.read")} onPress={onRead} />
            </View>
          </ScrollView>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  shade: { backgroundColor: "rgba(0,0,0,0.82)" },
  page: { flex: 1 },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    minHeight: 52,
  },
  name: { ...sf.heavy, fontSize: 17, color: P.spark },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    ...sf.heavy,
    paddingHorizontal: 20,
    marginTop: 6,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.6,
    textAlign: "center",
    color: P.inkOnNight,
  },
  ring: { alignSelf: "center", marginTop: 6 },
  art: { position: "absolute", overflow: "hidden", backgroundColor: P.card },
  target: { position: "absolute", width: 64, height: 64 },
  words: {
    minHeight: 132,
    paddingHorizontal: 28,
    alignItems: "center",
    gap: 8,
  },
  note: { ...sf.bold, fontSize: 14 },
  heading: {
    ...sf.heavy,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.7,
    textAlign: "center",
    color: P.inkOnNight,
  },
  means: {
    ...sf.regular,
    fontSize: 17,
    lineHeight: 24,
    textAlign: "center",
    color: "#E5E5E5",
  },
  read: { paddingHorizontal: 20, marginTop: 20 },
});
