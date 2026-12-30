/**
 * Snaps to whole words. VoiceOver adjusts the end with swipes and the start
 * with actions.
 */
import type { LayoutRectangle } from "react-native";
import { useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import type { QuoteRange } from "./model/quote-words";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D, haptic } from "./kit";
import { rangeOfWords, wordsInRange, wordTokens } from "./model/quote-words";

const GAP = 4;
/** Half the 44pt touch target around each handle's line and dot. */
const GRAB = 24;
const KNOB = 12;

/** Distance from a touch to a vertical handle running from `top` to `bottom`. */
function toHandle(
  x: number,
  y: number,
  hx: number,
  top: number,
  bottom: number,
) {
  const dy = y < top ? top - y : y > bottom ? y - bottom : 0;
  return Math.hypot(x - hx, dy);
}

export function QuoteSelector({
  text,
  range,
  onChange,
  onDragging,
}: {
  text: string;
  range: QuoteRange;
  onChange: (range: QuoteRange) => void;
  /** True while a handle is held, so the screen can stop scrolling. */
  onDragging?: (dragging: boolean) => void;
}) {
  const { t } = useAppTranslation();
  const tokens = useMemo(() => wordTokens(text), [text]);
  const rects = useRef<LayoutRectangle[]>([]);
  const [, setLaidOut] = useState(0);
  const frame = useRef<number | null>(null);
  const selected = wordsInRange(tokens, range) ?? { from: 0, to: 0 };
  const { from, to } = selected;

  const dragging = useRef<{
    which: "start" | "end";
    /** From the touch to the middle of the handle's word, so the word under the handle moves, not the word under the finger. */
    dx: number;
    dy: number;
  } | null>(null);
  const start = rects.current[from];
  const end = rects.current[to];

  const select = (a: number, b: number) => {
    const next = rangeOfWords(text, tokens, a, b);
    if (next.start === range.start && next.end === range.end) return;
    haptic.tap();
    onChange(next);
  };

  const wordAt = (x: number, y: number) => {
    let best = -1;
    let bestScore = Infinity;
    rects.current.forEach((r, i) => {
      const dy =
        y < r.y ? r.y - y : y > r.y + r.height ? y - r.y - r.height : 0;
      const dx = x < r.x ? r.x - x : x > r.x + r.width ? x - r.x - r.width : 0;
      const score = dy * 1000 + dx;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    return best;
  };

  const dragTo = (which: "start" | "end", x: number, y: number) => {
    const at = wordAt(x, y);
    if (at < 0) return;
    if (which === "start") select(Math.min(at, to), to);
    else select(from, Math.max(at, from));
  };

  const tapAt = (x: number, y: number) => {
    const at = wordAt(x, y);
    if (at < 0) return;
    if (at < from) select(at, to);
    else if (at > to) select(from, at);
    else if (at - from < to - at) select(at, to);
    else select(from, at);
  };

  // Hit testing reads layout kept on the JS thread, and the card is small.
  const pan = Gesture.Pan()
    .runOnJS(true)
    .manualActivation(true)
    .onTouchesDown((event, manager) => {
      const touch = event.allTouches[0];
      if (!touch || !start || !end) return manager.fail();
      const ds = toHandle(
        touch.x,
        touch.y,
        start.x,
        start.y - KNOB,
        start.y + start.height,
      );
      const de = toHandle(
        touch.x,
        touch.y,
        end.x + end.width - GAP,
        end.y,
        end.y + end.height + KNOB,
      );
      if (Math.min(ds, de) > GRAB) return manager.fail();
      const which = de <= ds ? "end" : "start";
      const word = which === "end" ? end : start;
      const anchorX =
        which === "end" ? end.x + end.width - GAP - 1 : start.x + 1;
      dragging.current = {
        which,
        dx: anchorX - touch.x,
        dy: word.y + word.height / 2 - touch.y,
      };
      onDragging?.(true);
      manager.activate();
    })
    .onUpdate((event) => {
      const held = dragging.current;
      if (held) dragTo(held.which, event.x + held.dx, event.y + held.dy);
    })
    .onFinalize(() => {
      if (!dragging.current) return;
      dragging.current = null;
      onDragging?.(false);
    })
    .hitSlop({ top: GRAB, bottom: GRAB, left: GRAB, right: GRAB });
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((event) => tapAt(event.x, event.y));

  const quoted = text.slice(range.start, range.end);
  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <View
        style={styles.words}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t("debate.compose.quoteA11y", { words: quoted })}
        accessibilityHint={t("debate.compose.quoteHint")}
        accessibilityActions={[
          { name: "increment", label: t("debate.compose.quoteMore") },
          { name: "decrement", label: t("debate.compose.quoteFewer") },
          {
            name: "startEarlier",
            label: t("debate.compose.quoteStartEarlier"),
          },
          { name: "startLater", label: t("debate.compose.quoteStartLater") },
        ]}
        onAccessibilityAction={(event) => {
          const last = tokens.length - 1;
          switch (event.nativeEvent.actionName) {
            case "increment":
              return select(from, Math.min(last, to + 1));
            case "decrement":
              return select(from, Math.max(from, to - 1));
            case "startEarlier":
              return select(Math.max(0, from - 1), to);
            case "startLater":
              return select(Math.min(to, from + 1), to);
          }
        }}
      >
        {tokens.map((token, i) => {
          const on = i >= from && i <= to;
          return (
            <View
              key={token.start}
              style={[styles.word, on && i < to && styles.on]}
              onLayout={(event) => {
                rects.current[i] = event.nativeEvent.layout;
                frame.current ??= requestAnimationFrame(() => {
                  frame.current = null;
                  setLaidOut((n) => n + 1);
                });
              }}
            >
              <Text
                style={[
                  styles.text,
                  on && styles.textOn,
                  on && i === to && styles.on,
                ]}
              >
                {token.text}
              </Text>
            </View>
          );
        })}
        {start ? (
          <View
            pointerEvents="none"
            style={[
              styles.handle,
              { left: start.x - 1, top: start.y, height: start.height },
            ]}
          >
            <View style={[styles.knob, { top: -KNOB }]} />
          </View>
        ) : null}
        {end ? (
          <View
            pointerEvents="none"
            style={[
              styles.handle,
              { left: end.x + end.width - GAP, top: end.y, height: end.height },
            ]}
          >
            <View style={[styles.knob, { bottom: -KNOB }]} />
          </View>
        ) : null}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // The knobs stick out past the first and last lines. Padding keeps them,
  // and room to grab them, inside the view that takes the touch; the
  // negative margin keeps the card the same size.
  words: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingVertical: 4 + GRAB,
    marginVertical: -GRAB,
  },
  word: { paddingRight: GAP, marginBottom: 2 },
  on: { backgroundColor: "rgba(255,214,10,0.30)" },
  text: { color: D.muted, fontSize: 15, lineHeight: 22 },
  textOn: { color: "#FFFFFF" },
  handle: { position: "absolute", width: 2, backgroundColor: D.accent },
  knob: {
    position: "absolute",
    left: -(KNOB - 2) / 2,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: D.accent,
  },
});
