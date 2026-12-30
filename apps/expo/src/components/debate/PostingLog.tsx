/**
 * What the server is doing with a post while it sends, shown as a short log.
 *
 * The server answers once, so the log can't hear each step finish. The quick
 * checks (limits, quoted words) take milliseconds and are marked done as the
 * log opens. The reasoning check is the slow one, so it stays live with a
 * clock until the answer comes. Steps after it wait their turn rather than
 * claim progress nobody saw.
 */
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import type { AppStringKey } from "~/i18n/app-strings";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D } from "./kit";

const SPINNER = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
/** Gap between the quick lines, long enough to read each one go by. */
const QUICK_MS = 280;
/** Most posts come back sooner, already judged while being typed; no log flashes for those. */
const SHOW_AFTER_MS = 400;
/** Tall enough for the live line and about one line either side. */
const WINDOW = 150;
const FADE = 48;
const MONO = Platform.select({ ios: "Menlo", default: "monospace" });

interface Line {
  key: AppStringKey;
  /** The slow step: live until the server answers. */
  slow?: boolean;
}

export function PostingLog({
  quoting,
  checking,
  sourced,
}: {
  /** A reply: its quoted words are matched to the post. */
  quoting: boolean;
  /** Billion reads it for gaps in reasoning (every kind but proof). */
  checking: boolean;
  sourced: boolean;
}) {
  const { t } = useAppTranslation();
  const lines: Line[] = [
    { key: "debate.compose.log.limits" },
    ...(quoting ? [{ key: "debate.compose.log.quote" } as const] : []),
    ...(checking
      ? [{ key: "debate.compose.log.reasoning", slow: true } as const]
      : []),
    ...(sourced ? [{ key: "debate.compose.log.source" } as const] : []),
    { key: "debate.compose.log.save" },
  ];
  const quick = lines.findIndex((l) => l.slow);
  // Lines before the slow one finish on their own; the rest wait for the server.
  const settle = quick < 0 ? lines.length - 1 : quick;

  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(started);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 90);
    return () => clearInterval(id);
  }, []);
  const elapsed = now - started;
  const live = Math.min(
    settle,
    Math.floor(Math.max(0, elapsed - SHOW_AFTER_MS) / QUICK_MS),
  );
  const frame = SPINNER[Math.floor(elapsed / 90) % SPINNER.length];

  if (elapsed < SHOW_AFTER_MS) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(260)}
      style={styles.window}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={t(lines[live]?.key ?? "debate.compose.posting")}
    >
      <Scroll centerOn={live}>
        {lines.map((line, i) => {
          const done = i < live;
          const waiting = i > live;
          return (
            <View key={line.key} style={styles.row}>
              <Text
                style={[
                  styles.mark,
                  done ? styles.done : waiting ? styles.waiting : styles.now,
                ]}
              >
                {done ? "✓" : waiting ? "·" : frame}
              </Text>
              <Text
                style={[
                  styles.text,
                  done && styles.textDone,
                  waiting && styles.waiting,
                ]}
                numberOfLines={2}
              >
                {t(line.key)}
              </Text>
              {done || waiting ? null : (
                <Text style={styles.stamp}>{(elapsed / 1000).toFixed(1)}s</Text>
              )}
            </View>
          );
        })}
      </Scroll>
      <LinearGradient
        pointerEvents="none"
        colors={[D.sheet, "rgba(18,18,19,0)"]}
        style={[styles.fade, styles.fadeTop]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(18,18,19,0)", D.sheet]}
        style={[styles.fade, styles.fadeBottom]}
      />
    </Animated.View>
  );
}

/** Slides its rows so row `centerOn` sits in the middle of the window. */
function Scroll({
  centerOn,
  children,
}: {
  centerOn: number;
  children: ReactNode[];
}) {
  const [rows, setRows] = useState<{ y: number; height: number }[]>([]);
  const offset = useSharedValue<number | null>(null);
  const row = rows[centerOn];
  const target = row ? WINDOW / 2 - (row.y + row.height / 2) : null;
  useEffect(() => {
    if (target == null) return;
    offset.value =
      offset.value == null
        ? target
        : withTiming(target, {
            duration: 420,
            easing: Easing.out(Easing.cubic),
          });
  }, [target, offset]);
  const slide = useAnimatedStyle(() => ({
    opacity: offset.value == null ? 0 : 1,
    transform: [{ translateY: offset.value ?? 0 }],
  }));
  return (
    <Animated.View style={[styles.column, slide]}>
      {children.map((child, i) => (
        <View
          key={i}
          onLayout={(event) => {
            const { y, height } = event.nativeEvent.layout;
            setRows((prev) => {
              if (prev[i]?.y === y && prev[i].height === height) return prev;
              const next = [...prev];
              next[i] = { y, height };
              return next;
            });
          }}
        >
          {child}
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  window: {
    marginTop: 24,
    marginHorizontal: 16,
    height: WINDOW,
    overflow: "hidden",
  },
  column: { position: "absolute", left: 0, right: 0, top: 0, gap: 12 },
  fade: { position: "absolute", left: 0, right: 0, height: FADE },
  fadeTop: { top: 0 },
  fadeBottom: { bottom: 0 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  mark: { width: 14, fontFamily: MONO, fontSize: 13, lineHeight: 18 },
  // Not green: in a debate green means only "backs up".
  done: { color: D.muted },
  now: { color: D.accent },
  waiting: { color: "rgba(255,255,255,0.28)" },
  text: {
    flex: 1,
    fontFamily: MONO,
    fontSize: 13,
    lineHeight: 18,
    color: D.text,
  },
  textDone: { color: D.muted },
  stamp: {
    fontFamily: MONO,
    fontSize: 12,
    lineHeight: 18,
    color: D.muted,
    fontVariant: ["tabular-nums"],
  },
});
