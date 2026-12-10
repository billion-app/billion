/**
 * The drawings of the Elections tab: all the ballot questions on one
 * waterline, the two sides of each count as one pen stroke, a picture for each
 * question, and the people after one job face to face. Yes is the accent and No is white, never red or green, so no
 * colour suggests which is better.
 */
import type { LayoutChangeEvent } from "react-native";
import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Svg, { G, Path, Text as SvgText } from "react-native-svg";

import type { VisualKey } from "@acme/validators";

import type { Side } from "~/utils/ballot-score";
import { Icon } from "~/components/ui/Icon";
import { PaperPrint } from "~/components/viz/RowParts";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { closestQuestion, sharePercent } from "~/utils/ballot-score";
import { inkBlob, inkLine, inkNoise, inkStroke } from "~/utils/ink";
import { CountStroke } from "./CountStroke";
import { PortraitPrint } from "./PortraitPrint";

const NO = "#EDEDED";
const UNKNOWN = "rgba(255,255,255,0.3)";
const DOT = 11.5;
// A stem's length: a floor so a near tie still shows, then room for the lead.
const SHORT = 20;
const SPAN = 88;
// Air past the longest stem for its dot and the ring around a picked one.
const EDGE = DOT + 9;
// Room at the sides so the ring around an end dot is not cut off.
const SIDE = 7;

export interface TideQuestion {
  number: string;
  title: string;
  side?: Side;
  /** Share of the counted votes that said Yes. */
  yes?: number;
}

/**
 * Every statewide question on one waterline, which is half the votes. A stem
 * rises when Yes is ahead and drops when No is, further the bigger the lead.
 * Sliding along it reads out one question at a time.
 */
export function VoteTide({
  questions,
  onOpen,
}: {
  questions: readonly TideQuestion[];
  onOpen: (number: string) => void;
}) {
  const { t } = useAppTranslation();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  // Largest Yes lead to largest No lead, so the stems fall in one sweep.
  const order = [...questions].sort((a, b) => (b.yes ?? 50) - (a.yes ?? 50));
  const column = (width - SIDE * 2) / Math.max(1, order.length);
  const widest = Math.max(1, ...order.map((q) => Math.abs((q.yes ?? 50) - 50)));
  const closest = order[closestQuestion(order.map((q) => q.yes))];
  const shown = order.find((q) => q.number === picked) ?? closest;
  /** How far above or below the line a question's dot sits. */
  const rise = (q: TideQuestion) => {
    if (!q.side || q.side === "tied") return 0;
    const reach = SHORT + (Math.abs((q.yes ?? 50) - 50) / widest) * SPAN;
    return q.side === "yes" ? reach : -reach;
  };
  // Only as tall as today's count needs, with room for a note on each side.
  const half = Math.max(30, ...order.map(rise)) + EDGE;
  const height = half + Math.max(30, ...order.map((q) => -rise(q))) + EDGE;
  const end = (q: TideQuestion) => half - rise(q);
  // The notes go in the two corners the sweep leaves empty.
  const corners = order.slice(-4).every((q) => q.side === "no");
  const early = order.slice(0, 5).every((q) => q.side === "yes");
  const words = (q: TideQuestion) =>
    q.side === "yes"
      ? `${t("Yes ahead")} · ${sharePercent(q.yes ?? 0)}`
      : q.side === "no"
        ? `${t("No ahead")} · ${sharePercent(100 - (q.yes ?? 0))}`
        : q.side === "tied"
          ? t("Tied")
          : t("No votes counted yet");

  const pickAt = (x: number) => {
    const index = Math.max(
      0,
      Math.min(order.length - 1, Math.floor((x - SIDE) / column)),
    );
    const next = order[index];
    if (next) setPicked(next.number);
  };
  // Sideways reads the chart; up and down still scrolls the page.
  const slide = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onStart((event) => pickAt(event.x))
    .onUpdate((event) => pickAt(event.x));
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((event) => pickAt(event.x));

  return (
    <View>
      <GestureDetector gesture={Gesture.Race(slide, tap)}>
        <View
          collapsable={false}
          style={{ height }}
          onLayout={(event: LayoutChangeEvent) =>
            setWidth(event.nativeEvent.layout.width)
          }
          testID="vote-tide"
        >
          {width > 0 ? (
            <Svg width={width} height={height}>
              <Path
                d={inkLine(width, half, inkNoise("half"))}
                stroke="rgba(255,255,255,0.32)"
                strokeWidth={1.4}
                strokeLinecap="round"
                fill="none"
              />
              {order.map((q, index) => {
                const noise = inkNoise(`tide-${q.number}`);
                const x = SIDE + column * (index + 0.5);
                const y = end(q);
                const on = q.number === shown?.number;
                const colour =
                  q.side === "yes" ? P.spark : q.side ? NO : UNKNOWN;
                return (
                  <G key={q.number}>
                    {y !== half ? (
                      <Path
                        d={inkStroke({ x, y: half }, { x, y }, noise, 2.5)}
                        stroke={colour}
                        strokeWidth={on ? 4.5 : 3}
                        strokeLinecap="round"
                        fill="none"
                      />
                    ) : null}
                    <Path
                      d={inkBlob({ x, y }, on ? DOT + 2 : DOT, noise)}
                      fill={q.side === "yes" ? P.spark : P.canvas}
                      stroke={colour}
                      strokeWidth={on ? 3 : 2}
                    />
                    <SvgText
                      x={x}
                      y={y + 4}
                      fill={q.side === "yes" ? P.ink : P.inkOnNight}
                      fontSize={on ? 13 : 11.5}
                      fontWeight="800"
                      textAnchor="middle"
                    >
                      {q.number}
                    </SvgText>
                    {on ? (
                      // A loose pen ring around the one being read.
                      <Path
                        d={inkBlob({ x, y }, DOT + 7, noise)}
                        fill="none"
                        stroke={P.inkOnNight}
                        strokeWidth={1.6}
                        strokeLinecap="round"
                      />
                    ) : null}
                  </G>
                );
              })}
            </Svg>
          ) : null}
          {corners ? (
            <Text
              style={[s.aside, { right: 0, bottom: height - half + 6 }]}
              maxFontSizeMultiplier={1.2}
            >
              {t("The line is half the votes")}
            </Text>
          ) : null}
          {early ? (
            <Text
              style={[s.aside, { left: 0, top: half + 22 }]}
              maxFontSizeMultiplier={1.2}
            >
              {t("Longer stick, bigger lead.")}
              {"\n"}
              {t("Slide to read each one.")}
            </Text>
          ) : null}
          {/* One target per question for screen readers, which cannot slide. */}
          {order.map((q, index) => (
            <View
              key={q.number}
              pointerEvents="none"
              style={[
                s.target,
                { height, left: SIDE + column * index, width: column },
              ]}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`${t("Proposition {value1}", { value1: q.number })}, ${words(q)}`}
              accessibilityState={{ selected: q.number === shown?.number }}
              onAccessibilityTap={() => setPicked(q.number)}
              testID={`tide-${q.number}`}
            />
          ))}
        </View>
      </GestureDetector>

      {shown ? (
        <TouchableOpacity
          style={s.readout}
          onPress={() => onOpen(shown.number)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityHint={t("Opens the proposition detail")}
          accessibilityLiveRegion="polite"
          testID="tide-readout"
        >
          <View style={s.readoutCopy}>
            <Text style={[s.verdict, shown.side === "yes" && s.verdictYes]}>
              {picked === null && shown === closest ? `${t("Closest")} · ` : ""}
              {t("Prop {value1}", { value1: shown.number })} · {words(shown)}
            </Text>
            <Text style={s.readoutTitle} numberOfLines={2}>
              {shown.title}
            </Text>
          </View>
          <Icon name="arrowRight" size={20} color={P.spark} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export interface Contender {
  name: string;
  party?: string;
  photoUrl?: string;
  /** Share of the counted votes, once there are any. */
  share?: number;
  leading: boolean;
  /** What a screen reader says for this person. */
  label: string;
  onOpen: () => void;
}

/** One job: the people who want it, face to face, the one in front first. */
export function FaceOff({
  office,
  note,
  people,
}: {
  office: string;
  /** What the job is, for a list that explains it. */
  note?: string;
  people: readonly Contender[];
}) {
  const { t } = useAppTranslation();
  const front = people.find((person) => person.leading);
  return (
    <View style={s.faceOff}>
      <Text accessibilityRole="header" style={s.office}>
        {office}
      </Text>
      {note ? <Text style={s.officeNote}>{note}</Text> : null}
      <View style={s.faces}>
        {people.map((person) => (
          <TouchableOpacity
            key={person.name}
            style={s.person}
            onPress={person.onOpen}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={person.label}
            accessibilityHint={t("Opens the candidate page")}
          >
            <PortraitPrint
              name={person.name}
              photoUrl={person.photoUrl}
              leading={person.leading}
              style={s.face}
            />
            {person.share === undefined ? null : (
              <Text style={[s.share, person.leading && s.front]}>
                {sharePercent(person.share)}
              </Text>
            )}
            <Text style={s.name}>{person.name}</Text>
            {person.party ? <Text style={s.party}>{person.party}</Text> : null}
            {person.leading ? (
              <Text style={s.ahead}>{t("Leading")}</Text>
            ) : null}
          </TouchableOpacity>
        ))}
      </View>
      {front?.share !== undefined && people.length === 2 ? (
        <CountStroke yes={front.share} seed={office} />
      ) : null}
    </View>
  );
}

/** The question's picture with its ballot number on the corner. */
export function QuestionPrint({
  number,
  subject,
}: {
  number: string;
  subject: VisualKey;
}) {
  return (
    <View style={s.printWrap} accessible={false}>
      <PaperPrint seed={`question-${number}`}>
        <SubjectArt
          subject={subject}
          seed={`question-${number}`}
          style={s.art}
        />
      </PaperPrint>
      <View style={s.badge}>
        <Text style={s.badgeText} maxFontSizeMultiplier={1.1}>
          {number}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  faceOff: { gap: 14, paddingVertical: 22 },
  office: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.6,
    textAlign: "center",
    color: P.inkOnNight,
  },
  officeNote: {
    ...sf.regular,
    marginTop: -8,
    fontSize: 17,
    lineHeight: 23,
    textAlign: "center",
    color: P.quiet,
  },
  faces: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 16,
    rowGap: 20,
    paddingTop: 6,
  },
  person: { flexBasis: "46%", flexGrow: 1, alignItems: "center", gap: 3 },
  face: { alignSelf: "stretch", marginBottom: 8 },
  share: {
    ...sf.heavy,
    fontSize: 42,
    lineHeight: 48,
    letterSpacing: -1,
    color: P.inkOnNight,
    fontVariant: ["tabular-nums"],
  },
  front: { color: P.spark },
  name: {
    ...sf.bold,
    fontSize: 17,
    lineHeight: 22,
    textAlign: "center",
    color: P.inkOnNight,
  },
  party: { ...sf.regular, fontSize: 14, color: P.quiet },
  ahead: { ...sf.bold, fontSize: 14, color: P.spark },
  aside: {
    ...sf.medium,
    position: "absolute",
    fontSize: 14,
    lineHeight: 20,
    color: P.quiet,
  },
  target: { position: "absolute", top: 0 },
  readout: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 84,
    paddingTop: 14,
  },
  readoutCopy: { flex: 1, minWidth: 0, gap: 4 },
  readoutTitle: {
    ...sf.regular,
    fontSize: 18,
    lineHeight: 24,
    color: P.inkOnNight,
  },
  verdict: { ...sf.bold, fontSize: 15, color: P.inkOnNight },
  verdictYes: { color: P.spark },
  printWrap: { alignSelf: "flex-start" },
  art: { flex: 1 },
  badge: {
    position: "absolute",
    left: -6,
    bottom: -8,
    minWidth: 32,
    height: 32,
    paddingHorizontal: 6,
    borderRadius: 16,
    backgroundColor: P.spark,
    borderWidth: 2.5,
    borderColor: P.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { ...sf.heavy, fontSize: 15, color: P.ink },
});
