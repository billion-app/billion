import type { ReactNode } from "react";
import type {
  NativeSyntheticEvent,
  StyleProp,
  TextLayoutEventData,
  TextStyle,
} from "react-native";
import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

import { D } from "./kit";

export interface WordsRange {
  start: number;
  end: number;
}

/** `lit` also tints the words the Answer card is about; `answered` greys them. */
export type SquiggleTone = "open" | "lit" | "answered";

export interface Squiggle extends WordsRange {
  tone?: SquiggleTone;
}

const TINT = "rgba(255,159,10,0.2)";

type Line = TextLayoutEventData["lines"][number];

interface Piece {
  line: Line;
  tone: SquiggleTone;
  lineThroughRun: string;
  run: string;
}

const WAVE = { length: 4, height: 1.6, stroke: 1.4 };

function piecesOf(lines: Line[], text: string, ranges: Squiggle[]) {
  let offset = 0;
  const starts = lines.map((line) => {
    const at = offset;
    offset += line.text.length;
    return at;
  });
  if (offset !== text.length) return [];
  const pieces: Piece[] = [];
  for (const range of ranges)
    lines.forEach((line, i) => {
      const lineStart = starts[i] ?? 0;
      const from = Math.max(range.start, lineStart) - lineStart;
      const to = Math.min(range.end, lineStart + line.text.length) - lineStart;
      if (to <= from) return;
      const slice = line.text.slice(from, to);
      const run = slice.trim();
      if (!run) return;
      const end = from + slice.trimEnd().length;
      pieces.push({
        line,
        tone: range.tone ?? "open",
        lineThroughRun: line.text.slice(0, end),
        run,
      });
    });
  return pieces;
}

function wavePath(x0: number, x1: number, y: number) {
  const { length, height } = WAVE;
  let d = `M${x0.toFixed(1)} ${y.toFixed(1)}`;
  let up = true;
  for (let x = x0; x < x1; x += length / 2) {
    const next = Math.min(x + length / 2, x1);
    const peak = y + (up ? -height : height);
    d += ` Q${((x + next) / 2).toFixed(1)} ${peak.toFixed(1)} ${next.toFixed(1)} ${y.toFixed(1)}`;
    up = !up;
  }
  return d;
}

/**
 * React Native can't draw a wavy underline, so the text's own line layout says
 * where each run sits and hidden one-line copies measure how wide the words
 * before it are.
 */
export function useSquiggles(
  text: string,
  ranges: Squiggle[],
  style: StyleProp<TextStyle>,
  maxFontSizeMultiplier?: number,
) {
  const [lines, setLines] = useState<Line[] | null>(null);
  const [widths, setWidths] = useState<ReadonlyMap<string, number>>(new Map());
  const pieces = useMemo(
    () => (lines && ranges.length ? piecesOf(lines, text, ranges) : []),
    [lines, text, ranges],
  );
  const needed = [...new Set(pieces.flatMap((p) => [p.lineThroughRun, p.run]))];
  const missing = needed.filter((words) => !widths.has(words));

  const onTextLayout = (event: NativeSyntheticEvent<TextLayoutEventData>) =>
    setLines(event.nativeEvent.lines);

  const marks = pieces.flatMap((piece) => {
    const lineThroughRun = widths.get(piece.lineThroughRun);
    const run = widths.get(piece.run);
    if (lineThroughRun === undefined || run === undefined) return [];
    const { line } = piece;
    const x1 = line.x + lineThroughRun;
    const x0 = x1 - run;
    const bottom = line.y + line.height;
    return [
      {
        wave: wavePath(x0, x1, bottom - WAVE.height + 0.4),
        color: piece.tone === "answered" ? D.faint : D.owed,
        tint:
          piece.tone === "lit"
            ? { x: x0 - 2, y: line.y + 1, width: run + 4, height: line.height }
            : null,
      },
    ];
  });

  const overlay: ReactNode =
    ranges.length && lines ? (
      <>
        {missing.map((words) => (
          <Text
            key={words}
            style={[style, styles.measure]}
            numberOfLines={1}
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            onTextLayout={(event) => {
              const width = event.nativeEvent.lines[0]?.width ?? 0;
              setWidths((was) => new Map(was).set(words, width));
            }}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          >
            {words}
          </Text>
        ))}
        {marks.length ? (
          <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
            {marks.map(({ tint }, i) =>
              tint ? <Rect key={`t${i}`} {...tint} rx={3} fill={TINT} /> : null,
            )}
            {marks.map(({ wave, color }, i) => (
              <Path
                key={i}
                d={wave}
                stroke={color}
                strokeWidth={WAVE.stroke}
                strokeLinecap="round"
                fill="none"
              />
            ))}
          </Svg>
        ) : null}
      </>
    ) : null;

  return { onTextLayout, overlay };
}

export function SquiggledText({
  text,
  squiggles,
  style,
  maxFontSizeMultiplier,
}: {
  text: string;
  squiggles: Squiggle[];
  style: StyleProp<TextStyle>;
  maxFontSizeMultiplier?: number;
}) {
  const { onTextLayout, overlay } = useSquiggles(
    text,
    squiggles,
    style,
    maxFontSizeMultiplier,
  );
  return (
    <View>
      <Text
        style={style}
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        onTextLayout={onTextLayout}
      >
        {text}
      </Text>
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  measure: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 4000,
    opacity: 0,
  },
});
