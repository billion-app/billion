/**
 * The words of a post, with two handles around the ones being answered. The
 * handles drag and a tap on a word moves the nearer end, both snapping to
 * whole words. VoiceOver adjusts the end with swipes and the start with
 * actions.
 */
import type { LayoutRectangle } from "react-native";
import { useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";

import type { QuoteRange } from "~/utils/quote-words";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { rangeOfWords, wordsInRange, wordTokens } from "~/utils/quote-words";
import { D } from "./parts";

const GAP = 4;
/** Half the 44pt touch target around each handle's line and dot. */
const GRAB = 22;
const KNOB = 8;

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
}: {
  text: string;
  range: QuoteRange;
  onChange: (range: QuoteRange) => void;
}) {
  const { t } = useAppTranslation();
  const tokens = useMemo(() => wordTokens(text), [text]);
  const rects = useRef<LayoutRectangle[]>([]);
  const [, setLaidOut] = useState(0);
  const frame = useRef<number | null>(null);
  const { from, to } = wordsInRange(tokens, range) ?? { from: 0, to: 0 };

  const dragging = useRef<"start" | "end" | null>(null);
  const start = rects.current[from];
  const end = rects.current[to];

  const select = (a: number, b: number) => {
    const next = rangeOfWords(text, tokens, a, b);
    if (next.start !== range.start || next.end !== range.end) onChange(next);
  };

  const wordAt = (x: number, y: number) => {
    let best = -1;
    let bestScore = Infinity;
    rects.current.forEach((r, i) => {
      const dy =
        y < r.y ? r.y - y : y > r.y + r.height ? y - r.y - r.height : 0;
      const dx = x < r.x ? r.x - x : x > r.x + r.width ? x - r.x - r.width : 0;
      // The line the finger is on matters more than how far along it is.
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
      dragging.current = de <= ds ? "end" : "start";
      manager.activate();
    })
    .onUpdate((event) => {
      if (dragging.current) dragTo(dragging.current, event.x, event.y);
    })
    .onFinalize(() => {
      dragging.current = null;
    })
    .hitSlop({ top: GRAB, bottom: GRAB, left: GRAB, right: GRAB });
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((event) => tapAt(event.x, event.y));

  const quoted = text.slice(range.start, range.end);
  return (
    // A modal sheet is outside the app's own gesture root.
    <GestureHandlerRootView>
      <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
        <View
          style={s.words}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t("debate.quote.a11y", { words: quoted })}
          accessibilityHint={t("debate.quote.hint")}
          accessibilityActions={[
            { name: "increment", label: t("debate.quote.more") },
            { name: "decrement", label: t("debate.quote.fewer") },
            { name: "startEarlier", label: t("debate.quote.startEarlier") },
            { name: "startLater", label: t("debate.quote.startLater") },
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
          testID="debate-quote-words"
        >
          {tokens.map((token, i) => {
            const on = i >= from && i <= to;
            return (
              <View
                key={token.start}
                style={[s.word, on && i < to && s.on]}
                onLayout={(event) => {
                  rects.current[i] = event.nativeEvent.layout;
                  frame.current ??= requestAnimationFrame(() => {
                    frame.current = null;
                    setLaidOut((n) => n + 1);
                  });
                }}
              >
                <Text
                  style={[s.text, on && s.textOn, on && i === to && s.on]}
                  testID={`debate-quote-word-${i}`}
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
                s.handle,
                { left: start.x - 1, top: start.y, height: start.height },
              ]}
            >
              <View style={[s.knob, { top: -KNOB }]} />
            </View>
          ) : null}
          {end ? (
            <View
              pointerEvents="none"
              style={[
                s.handle,
                {
                  left: end.x + end.width - GAP,
                  top: end.y,
                  height: end.height,
                },
              ]}
            >
              <View style={[s.knob, { bottom: -KNOB }]} />
            </View>
          ) : null}
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({
  words: { flexDirection: "row", flexWrap: "wrap", paddingVertical: 4 },
  word: { paddingRight: GAP, marginBottom: 2 },
  on: { backgroundColor: D.marked },
  text: { ...sf.medium, fontSize: 15, lineHeight: 22, color: D.soft },
  textOn: { color: D.name },
  handle: { position: "absolute", width: 2, backgroundColor: D.handle },
  knob: {
    position: "absolute",
    left: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: D.handle,
  },
});
