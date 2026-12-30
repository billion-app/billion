/**
 * What the server is doing with a post while it sends, shown as a short log.
 *
 * The server answers once, so the log can't hear each step finish. The quick
 * checks (limits, quoted words) take milliseconds and are marked done as the
 * log opens. The reasoning check is the slow one, so it stays live with a
 * clock until the answer comes. Steps after it wait their turn rather than
 * claim progress nobody saw.
 */
import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import type { AppStringKey } from "~/i18n/app-strings";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D } from "./kit";

const SPINNER = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
/** Gap between the quick lines, long enough to read each one go by. */
const QUICK_MS = 280;
/** Most posts come back sooner, already judged while being typed; no log flashes for those. */
const SHOW_AFTER_MS = 400;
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
      entering={FadeInDown.duration(220)}
      style={styles.log}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={t(lines[live]?.key ?? "debate.compose.posting")}
    >
      {lines.slice(0, live + 1).map((line, i) => {
        const done = i < live;
        return (
          <Animated.View
            key={line.key}
            entering={FadeInDown.duration(220)}
            style={styles.row}
          >
            <Text style={[styles.mark, done ? styles.done : styles.now]}>
              {done ? "✓" : frame}
            </Text>
            <Text
              style={[styles.text, done && styles.textDone]}
              numberOfLines={2}
            >
              {t(line.key)}
            </Text>
            {done ? null : (
              <Text style={styles.stamp}>{(elapsed / 1000).toFixed(1)}s</Text>
            )}
          </Animated.View>
        );
      })}
      {lines.slice(live + 1).map((line) => (
        <View key={line.key} style={styles.row}>
          <Text style={[styles.mark, styles.waiting]}>·</Text>
          <Text style={[styles.text, styles.waiting]} numberOfLines={2}>
            {t(line.key)}
          </Text>
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  log: {
    marginTop: 24,
    marginHorizontal: 16,
    padding: 14,
    gap: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
    backgroundColor: "rgba(255,255,255,0.03)",
  },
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
