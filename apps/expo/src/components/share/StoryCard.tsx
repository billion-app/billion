/**
 * The three 9:16 story cards, drawn in the app and captured as the image that
 * is shared, so the preview is exactly what goes out.
 *
 * The card is laid out at a fixed 360×640 points and never reflows: it is a
 * picture, captured at 1080×1920. That is why its text ignores Dynamic Type;
 * the card carries a spoken summary for VoiceOver instead.
 *
 * Layout: flat black like the prototype; the header sits at the top, the
 * footer at the bottom, and the content block fills the middle, so a short
 * card has no floating band of empty space.
 *
 * Build-in (owner, Dec 9): the card arrives as one object, then its parts in
 * reading order with a short, uneven stagger. Yes and No are one part, so
 * they enter on the same frame with the same motion. Under reduce motion the
 * whole card fades in at once.
 */
import type { ReactNode, Ref } from "react";
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  Keyframe,
  ReduceMotion,
} from "react-native-reanimated";

import { outcomeSquares } from "@acme/validators";

import type { MindCard, PuzzleCard, QuestionCard, StoryCard } from "./cards";
import type { AppTranslation } from "~/hooks/useAppTranslation";
import { D, DebateSymbol, EASE_OUT, SIDE_COLOR, SYMBOL } from "../debate/kit";
import { clampAtWord, KICKER_CHARS } from "./cards";

export const CARD_SIZE = { width: 360, height: 640 } as const;

const CARD_IN_MS = 260;
const PART_IN_MS = 220;
const PART_RISE = 6;

/**
 * When each part starts, in ms after the card starts. The gaps are uneven on
 * purpose (60, 90, 110…): an even stagger reads as a machine dealing cards.
 */
const TIMELINE = {
  question: { header: 140, hook: 200, sides: 290, cite: 400 },
  mind: {
    header: 140,
    hook: 200,
    question: 290,
    read: 380,
    ask: 490,
    foot: 540,
  },
  puzzle: {
    header: 140,
    hook: 200,
    given: 270,
    slot: 330,
    conclusion: 390,
    result: 490,
    foot: 540,
  },
} as const satisfies Record<StoryCard["kind"], Record<string, number>>;

const DURATION_REDUCED = 200;

/** How long until the whole card has settled, so a capture never catches it mid-motion. */
export function buildInMs(kind: StoryCard["kind"], reduce: boolean): number {
  if (reduce) return DURATION_REDUCED;
  return Math.max(CARD_IN_MS, ...Object.values(TIMELINE[kind])) + PART_IN_MS;
}

const cardIn = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.96 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE_OUT },
})
  .duration(CARD_IN_MS)
  .reduceMotion(ReduceMotion.Never);

const cardInReduced = FadeIn.duration(DURATION_REDUCED).reduceMotion(
  ReduceMotion.Never,
);

const partIn = (at: number) =>
  FadeInDown.withInitialValues({
    opacity: 0,
    transform: [{ translateY: PART_RISE }],
  })
    .delay(at)
    .duration(PART_IN_MS)
    .easing(EASE_OUT)
    .reduceMotion(ReduceMotion.Never);

interface Motion {
  /** False renders the card at rest, as when it is not the sheet's first paint. */
  play: boolean;
  reduce: boolean;
}

function Part({
  at,
  motion,
  style,
  children,
}: {
  at: number;
  motion: Motion;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <Animated.View
      entering={motion.play && !motion.reduce ? partIn(at) : undefined}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

/** Card text is part of a fixed-size picture, so it never scales. */
function CardText({
  style,
  children,
  lines,
}: {
  style: StyleProp<TextStyle>;
  children: ReactNode;
  lines?: number;
}) {
  return (
    <Text allowFontScaling={false} numberOfLines={lines} style={style}>
      {children}
    </Text>
  );
}

function Header({ right }: { right: string }) {
  return (
    <View style={s.header}>
      <CardText style={s.wordmark}>Billion</CardText>
      <CardText style={s.kicker} lines={2}>
        {clampAtWord(right, KICKER_CHARS)}
      </CardText>
    </View>
  );
}

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[s.badge, { borderColor: color }]}>
      <CardText style={[s.badgeText, { color }]} lines={1}>
        {label}
      </CardText>
    </View>
  );
}

function Row({
  badge,
  badgeColor = D.faint,
  children,
}: {
  badge: string;
  badgeColor?: string;
  children: ReactNode;
}) {
  return (
    <View style={s.row}>
      <Badge label={badge} color={badgeColor} />
      <View style={s.rowBody}>{children}</View>
    </View>
  );
}

function Slot({ text, big }: { text: string; big?: boolean }) {
  return (
    <View style={[s.slot, big && s.slotBig]}>
      <CardText style={[s.slotText, big && s.slotTextBig]}>{text}</CardText>
    </View>
  );
}

function measureKicker(
  card: QuestionCard | MindCard,
  t: AppTranslation["t"],
): string {
  if (!card.measure) return "";
  const prop = t("shareDebate.card.prop", { number: card.measure.number });
  return card.measure.title ? `${prop} · ${card.measure.title}` : prop;
}

function QuestionBody({
  card,
  host,
  motion,
  t,
}: {
  card: QuestionCard;
  host: string;
  motion: Motion;
  t: AppTranslation["t"];
}) {
  const at = TIMELINE.question;
  const sides = card.sides;
  const cite = sides
    ? sides.yes.via === sides.no.via
      ? t("shareDebate.card.bothQuotes", { via: sides.yes.via })
      : t("shareDebate.card.quotesFrom", {
          yes: sides.yes.via,
          no: sides.no.via,
        })
    : null;
  return (
    <>
      <Part at={at.header} motion={motion}>
        <Header right={measureKicker(card, t)} />
      </Part>
      <View style={s.middle}>
        <Part at={at.hook} motion={motion}>
          <CardText style={s.hook} lines={5}>
            {card.question}
          </CardText>
        </Part>
        {sides ? (
          // One part for both sides: they must arrive on the same frame.
          <Part at={at.sides} motion={motion}>
            <Row badge={t("shareDebate.card.yes")} badgeColor={SIDE_COLOR.yes}>
              <CardText style={[s.label, { color: SIDE_COLOR.yes }]}>
                {t("shareDebate.card.supportersSay")}
              </CardText>
              <CardText style={s.quote} lines={5}>
                {`“${sides.yes.quote}”`}
              </CardText>
            </Row>
            <Row badge={t("shareDebate.card.no")} badgeColor={SIDE_COLOR.no}>
              <CardText style={[s.label, { color: SIDE_COLOR.no }]}>
                {t("shareDebate.card.opponentsSay")}
              </CardText>
              <CardText style={s.quote} lines={5}>
                {`“${sides.no.quote}”`}
              </CardText>
            </Row>
          </Part>
        ) : (
          <Part at={at.sides} motion={motion}>
            <CardText style={s.ask}>{t("shareDebate.card.noQuotes")}</CardText>
          </Part>
        )}
      </View>
      <Part at={at.cite} motion={motion}>
        <CardText style={s.cite}>{cite ? `${cite} · ${host}` : host}</CardText>
      </Part>
    </>
  );
}

function MindBody({
  card,
  host,
  motion,
  t,
}: {
  card: MindCard;
  host: string;
  motion: Motion;
  t: AppTranslation["t"];
}) {
  const at = TIMELINE.mind;
  const kicker = measureKicker(card, t);
  return (
    <>
      <Part at={at.header} motion={motion}>
        <Header right={kicker ? `${card.name} · ${kicker}` : card.name} />
      </Part>
      <View style={[s.middle, s.middleSpread]}>
        <Part at={at.hook} motion={motion}>
          <CardText style={[s.hook, s.hookShort]}>
            {t("shareDebate.card.mindHeadline")}
          </CardText>
        </Part>
        <Part at={at.question} motion={motion}>
          <Row badge="1">
            <CardText style={[s.label, s.muted]}>
              {t("shareDebate.card.theQuestion")}
            </CardText>
            <CardText style={[s.quote, s.quoteLarge, s.muted]} lines={4}>
              {card.question}
            </CardText>
          </Row>
        </Part>
        <Part at={at.read} motion={motion}>
          <Row badge="2">
            <CardText style={[s.label, s.muted]}>
              {t("shareDebate.card.thenIRead")}
            </CardText>
            <CardText style={[s.quote, s.quoteLarge]} lines={6}>
              {`“${card.read}”`}
            </CardText>
            {card.citation ? (
              <CardText style={s.citation} lines={3}>
                {card.citation.text
                  ? `${card.citation.label}: “${card.citation.text}”`
                  : card.citation.label}
              </CardText>
            ) : null}
          </Row>
        </Part>
        <Part at={at.ask} motion={motion}>
          <Row badge="?" badgeColor={D.accent}>
            <Slot text={t("shareDebate.card.wouldItChange")} big />
          </Row>
        </Part>
      </View>
      <Part at={at.foot} motion={motion}>
        <CardText style={s.cite}>{host}</CardText>
      </Part>
    </>
  );
}

function PuzzleBody({
  card,
  host,
  motion,
  t,
  dateLabel,
}: {
  card: PuzzleCard;
  host: string;
  motion: Motion;
  t: AppTranslation["t"];
  dateLabel: string;
}) {
  const at = TIMELINE.puzzle;
  const squares = outcomeSquares(card.outcome, card.tries);
  return (
    <>
      <Part at={at.header} motion={motion}>
        <Header right={dateLabel} />
      </Part>
      <View style={s.middle}>
        <Part at={at.hook} motion={motion}>
          <CardText style={[s.hook, s.hookShort]}>
            {t("shareDebate.card.puzzleTitle")}
          </CardText>
        </Part>
        <Part at={at.given} motion={motion}>
          <Row badge="1">
            <CardText style={[s.quote, s.quoteLarge]} lines={4}>
              {card.given}
            </CardText>
          </Row>
        </Part>
        <Part at={at.slot} motion={motion}>
          <Row badge="2" badgeColor={D.accent}>
            <Slot text="?" />
          </Row>
        </Part>
        <Part at={at.conclusion} motion={motion}>
          <Row badge={t("shareDebate.card.so")}>
            <CardText style={[s.quote, s.quoteLarge]} lines={4}>
              {card.conclusion}
            </CardText>
          </Row>
        </Part>
        <Part at={at.result} motion={motion} style={s.result}>
          <View style={s.squares}>
            {squares.map((square, index) => (
              <View
                key={index}
                style={[
                  s.square,
                  square === "solved" && s.squareSolved,
                  square === "wrong" && s.squareWrong,
                ]}
              >
                {square === "wrong" ? (
                  <DebateSymbol
                    name={SYMBOL.cross}
                    size={14}
                    weight="bold"
                    color={D.card}
                  />
                ) : null}
              </View>
            ))}
          </View>
          <CardText style={s.resultText}>
            {card.outcome.solved
              ? t("shareDebate.card.solved", {
                  n: card.outcome.tries,
                  tries: card.tries,
                })
              : t("shareDebate.card.missed", { tries: card.tries })}
          </CardText>
        </Part>
      </View>
      <Part at={at.foot} motion={motion}>
        <CardText style={s.cite}>{host}</CardText>
      </Part>
    </>
  );
}

/** What VoiceOver reads for the card, since its text is one picture. */
export function cardLabel(card: StoryCard, t: AppTranslation["t"]): string {
  switch (card.kind) {
    case "question":
      return card.sides
        ? t("shareDebate.card.label.question", {
            question: card.question,
            yes: card.sides.yes.quote,
            no: card.sides.no.quote,
          })
        : t("shareDebate.card.label.questionOnly", { question: card.question });
    case "mind":
      return t("shareDebate.card.label.mind", {
        question: card.question,
        read: card.read,
      });
    case "puzzle":
      return t("shareDebate.card.label.puzzle", {
        given: card.given,
        conclusion: card.conclusion,
        result: card.outcome.solved
          ? t("shareDebate.card.solved", {
              n: card.outcome.tries,
              tries: card.tries,
            })
          : t("shareDebate.card.missed", { tries: card.tries }),
      });
  }
}

export function StoryCardView({
  card,
  host,
  play,
  reduce,
  t,
  dateLabel = "",
  captureRef,
}: {
  card: StoryCard;
  host: string;
  play: boolean;
  reduce: boolean;
  t: AppTranslation["t"];
  /** The puzzle's day, already formatted for the reader. */
  dateLabel?: string;
  captureRef?: Ref<View>;
}) {
  const motion = { play, reduce };
  return (
    <Animated.View
      entering={play ? (reduce ? cardInReduced : cardIn) : undefined}
      style={s.frame}
    >
      {/* The capture target sits inside the animated frame so the image is
          always the card at rest, whatever the frame is doing. */}
      <View
        ref={captureRef}
        collapsable={false}
        style={s.card}
        accessible
        accessibilityRole="image"
        accessibilityLabel={cardLabel(card, t)}
      >
        <View style={s.body}>
          {card.kind === "question" ? (
            <QuestionBody card={card} host={host} motion={motion} t={t} />
          ) : card.kind === "mind" ? (
            <MindBody card={card} host={host} motion={motion} t={t} />
          ) : (
            <PuzzleBody
              card={card}
              host={host}
              motion={motion}
              t={t}
              dateLabel={dateLabel}
            />
          )}
        </View>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  frame: {
    width: CARD_SIZE.width,
    height: CARD_SIZE.height,
    borderRadius: 22,
    overflow: "hidden",
  },
  card: {
    width: CARD_SIZE.width,
    height: CARD_SIZE.height,
    backgroundColor: "#0A0A0A",
  },
  body: {
    flex: 1,
    paddingHorizontal: 28,
    paddingTop: 36,
    paddingBottom: 30,
  },
  /** The content block between the header and the footer. */
  middle: { flex: 1, justifyContent: "center", paddingVertical: 8 },
  /** A short card spreads its parts instead of floating them in a band. */
  middleSpread: { justifyContent: "space-between", paddingVertical: 20 },
  header: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 12,
  },
  wordmark: {
    color: D.accent,
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.35,
  },
  kicker: {
    flexShrink: 1,
    color: D.muted,
    fontSize: 13,
    lineHeight: 17,
    textAlign: "right",
  },
  hook: {
    color: D.text,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "800",
    letterSpacing: -0.8,
    marginBottom: 12,
  },
  /** A one-line headline (mind, puzzle) gets the room a question would use. */
  hookShort: {
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1,
    marginBottom: 18,
  },
  row: {
    flexDirection: "row",
    gap: 14,
    paddingVertical: 11,
  },
  rowBody: { flex: 1 },
  badge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 13, fontWeight: "700" },
  label: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.1,
    marginBottom: 3,
  },
  quote: {
    color: D.text,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600",
  },
  quoteLarge: { fontSize: 20, lineHeight: 27 },
  muted: { color: D.muted },
  citation: {
    color: D.muted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    marginTop: 8,
  },
  ask: {
    color: D.text,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600",
    marginTop: 8,
  },
  cite: {
    color: D.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  slot: {
    minHeight: 44,
    borderWidth: 2.5,
    borderStyle: "dashed",
    borderColor: D.accent,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  slotBig: { minHeight: 50 },
  slotText: { color: D.accent, fontSize: 20, fontWeight: "700" },
  slotTextBig: { fontSize: 19, textAlign: "center" },
  result: { marginTop: 14 },
  squares: { flexDirection: "row", gap: 6 },
  square: {
    width: 30,
    height: 30,
    borderRadius: 7,
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
  },
  squareSolved: { backgroundColor: D.accent },
  squareWrong: { backgroundColor: D.faint },
  resultText: {
    color: D.text,
    fontSize: 16,
    fontWeight: "600",
    marginTop: 10,
  },
});
