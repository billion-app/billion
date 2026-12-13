/**
 * The moving pictures on the first-visit pages: short scripted loops that act
 * out the debate with its own pieces. A demo runs only while its page is in
 * view, and with reduced motion it simply shows how the story ends.
 */
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Reanimated, {
  Easing,
  FadeIn,
  FadeInDown,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import Svg, {
  Defs,
  G,
  Path,
  Text as SvgText,
  TextPath,
} from "react-native-svg";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { Mascot } from "./Mascot";
import { D, Glyph } from "./parts";

/** Walks through a story's beats, each lasting its time, then starts over. */
function useScript(active: boolean, beats: readonly number[]) {
  const still = useReducedMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!active || still) return;
    const timer = setTimeout(
      () => setStep((now) => (now + 1) % beats.length),
      beats[step],
    );
    return () => clearTimeout(timer);
  }, [active, still, step, beats]);
  return still ? beats.length - 1 : active ? step : 0;
}

/* ------------------------------------------------------------ the ribbons */

/**
 * Three ribbons that carry the page's own words, in the debate's colours. Each
 * runs left to right, so no word is upside down, and none crosses itself. They
 * are painted one at a time, ribbon then words, so an upper ribbon hides what
 * is written beneath it.
 */
const RIBBONS = [
  {
    id: "white",
    color: "#FAFAFA",
    ink: "#101010",
    pace: -1,
    d: "M-60 82C60 -16 170 -6 230 56S370 124 460 34",
  },
  {
    id: "yes",
    color: D.yes,
    ink: "#03182E",
    pace: 1,
    d: "M-60 164C40 276 150 276 222 210S372 132 460 228",
  },
  {
    id: "no",
    color: D.no,
    ink: "#2E0318",
    pace: -1,
    d: "M-60 378C50 288 150 296 224 348S368 408 460 312",
  },
] as const;

/** How far the words travel before the run begins again. */
const TRAVEL = 900;

export function Ribbons({
  width,
  words,
  active,
}: {
  width: number;
  words: string;
  active: boolean;
}) {
  const still = useReducedMotion();
  const [moved, setMoved] = useState(0);
  useEffect(() => {
    if (!active || still) return;
    let frame = 0;
    let last = 0;
    const tick = (time: number) => {
      // About thirty steps a second is smooth for a slow drift.
      if (time - last > 32) {
        const passed = last ? time - last : 32;
        last = time;
        setMoved((now) => (now + passed * 0.028) % TRAVEL);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, still]);

  // Long enough to cover a ribbon wherever the run has carried it.
  const line = Array.from({ length: 14 }, () => words).join("   •   ");
  return (
    <Svg width={width} height={width * 1.13} viewBox="0 -26 400 452">
      <Defs>
        {RIBBONS.map((ribbon) => (
          <Path key={ribbon.id} id={ribbon.id} d={ribbon.d} />
        ))}
      </Defs>
      {RIBBONS.map((ribbon) => (
        <G key={ribbon.id}>
          {/* A black edge keeps one ribbon distinct from the next. */}
          <Path d={ribbon.d} stroke="#000000" strokeWidth={56} fill="none" />
          <Path
            d={ribbon.d}
            stroke={ribbon.color}
            strokeWidth={44}
            fill="none"
          />
          <SvgText fill={ribbon.ink} fontSize={21} fontWeight="700" dy={7.5}>
            <TextPath
              href={`#${ribbon.id}`}
              startOffset={ribbon.pace < 0 ? -moved : moved - TRAVEL}
            >
              {line}
            </TextPath>
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

/* ---------------------------------------------------------------- the cast */

function Bob({ delay, children }: { delay: number; children: ReactNode }) {
  const lift = useSharedValue(0);
  useEffect(() => {
    const ease = { duration: 900, easing: Easing.inOut(Easing.quad) };
    lift.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(1, ease), withTiming(0, ease)),
        -1,
        false,
      ),
    );
  }, [delay, lift]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: -12 * lift.value },
      { rotate: `${(lift.value - 0.5) * 6}deg` },
    ],
  }));
  return <Reanimated.View style={style}>{children}</Reanimated.View>;
}

/** Made-up readers for the pictures only, each with a character. */
const PICTURES = {
  "Priya S.": "comet",
  "Devon K.": "clover",
  "Maya R.": "heart",
  "Sam T.": "cloud",
} as const;
const CAST = ["Priya S.", "Devon K.", "Maya R.", "Sam T."] as const;

export function Cast({ size, active }: { size: number; active: boolean }) {
  return (
    <View style={s.cast}>
      {CAST.map((name, index) => (
        // Arriving again each time the page is opened.
        <Reanimated.View
          key={`${name}-${active}`}
          // No spring: an overshooting face swells past its neighbours.
          entering={ZoomIn.delay(index * 130).duration(380)}
          style={s.member}
        >
          <Bob delay={index * 260}>
            <Mascot name={name} mascot={PICTURES[name]} size={size} />
          </Bob>
          <Text style={s.memberName}>{name}</Text>
        </Reanimated.View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------- posts that appear */

function Sample({
  name,
  side,
  body,
  children,
}: {
  name: keyof typeof PICTURES;
  side: "yes" | "no";
  body: string;
  children?: ReactNode;
}) {
  const { t } = useAppTranslation();
  return (
    <Reanimated.View
      entering={FadeInDown.duration(360)}
      layout={LinearTransition.duration(300)}
      style={s.sample}
    >
      <Mascot name={name} mascot={PICTURES[name]} size={36} />
      <View style={{ flex: 1 }}>
        <Text style={s.name}>
          {name}
          <Text style={[s.side, { color: side === "yes" ? D.yes : D.no }]}>
            {"  "}
            {t(`debate.${side}`)}
          </Text>
        </Text>
        <Text style={s.body}>{body}</Text>
        {children}
      </View>
    </Reanimated.View>
  );
}

/** Types a line out, a letter at a time. */
function useTyped(text: string, typing: boolean) {
  const [length, setLength] = useState(0);
  useEffect(() => {
    if (!typing) return;
    let count = 0;
    const timer = setInterval(() => {
      count += 1;
      setLength(count);
      if (count >= text.length) clearInterval(timer);
    }, 38);
    return () => {
      clearInterval(timer);
      setLength(0);
    };
  }, [text, typing]);
  return Array.from(text).slice(0, length).join("");
}

// A reason, its answer, a challenge being written, and the challenge landing.
const TEST_BEATS = [1100, 1500, 3200, 2800] as const;

export function TestDemo({ active }: { active: boolean }) {
  const { t } = useAppTranslation();
  const step = useScript(active, TEST_BEATS);
  const challenge = t("debate.intro.sampleChallenge");
  const typed = useTyped(challenge, step === 2);

  return (
    <View style={s.testStage}>
      <Reanimated.View layout={LinearTransition.duration(300)} style={s.card}>
        <Sample
          name="Devon K."
          side="no"
          body={t("debate.intro.sampleClaim")}
        />
        {step >= 1 ? (
          <>
            <View style={s.rule} />
            <Sample
              name="Priya S."
              side="yes"
              body={t("debate.intro.sampleReply")}
            >
              {step === 3 ? (
                <Reanimated.Text entering={FadeIn.delay(450)} style={s.open}>
                  {t("debate.meta.unanswered", { count: 1 })}
                </Reanimated.Text>
              ) : null}
            </Sample>
          </>
        ) : null}
        {step === 3 ? (
          <>
            <View style={s.rule} />
            <Sample name="Maya R." side="no" body={challenge} />
          </>
        ) : (
          <Reanimated.View
            layout={LinearTransition.duration(300)}
            style={[s.reply, step === 2 && s.replyOn]}
          >
            <Mascot name="Maya R." mascot={PICTURES["Maya R."]} size={24} />
            <Text style={[s.replyText, !!typed && { color: D.text }]}>
              {typed || t("debate.challengeThis")}
            </Text>
          </Reanimated.View>
        )}
      </Reanimated.View>
    </View>
  );
}

// The bill's words, the pick, the post that uses them, and the check.
const PROOF_BEATS = [1300, 1700, 1100, 2800] as const;

export function ProofDemo({ active }: { active: boolean }) {
  const { t } = useAppTranslation();
  const step = useScript(active, PROOF_BEATS);
  const picked = useSharedValue(0);
  useEffect(() => {
    picked.value = withTiming(step >= 1 ? 1 : 0, { duration: 650 });
  }, [picked, step]);
  const wash = useAnimatedStyle(() => ({ width: `${picked.value * 100}%` }));

  return (
    <View style={s.proofStage}>
      <Reanimated.View layout={LinearTransition.duration(300)} style={s.card}>
        <Text style={s.source}>{t("debate.billText")}</Text>
        <View>
          <Reanimated.View style={[s.wash, wash]} />
          <Text style={s.quote}>{t("debate.intro.sampleBill")}</Text>
        </View>
      </Reanimated.View>
      {step >= 2 ? (
        <Reanimated.View entering={FadeInDown.duration(360)} style={s.card}>
          <Sample
            name="Maya R."
            side="yes"
            body={t("debate.intro.sampleProof")}
          >
            {step === 3 ? (
              <Reanimated.View entering={ZoomIn.duration(300)} style={s.pill}>
                <Glyph name="checked" size={14} color={D.text} />
                <Text style={s.pillText}>{t("debate.billText")}</Text>
              </Reanimated.View>
            ) : (
              // Holds the badge's place, so the card does not jump.
              <View style={s.pillSpace} />
            )}
          </Sample>
        </Reanimated.View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  cast: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 24,
    maxWidth: 340,
  },
  member: { alignItems: "center", gap: 8, width: 150 },
  memberName: { ...sf.semibold, fontSize: 15, color: D.name },
  // As tall as each finished story, so a card's top never moves as it grows.
  testStage: { minHeight: 310 },
  proofStage: { minHeight: 296, gap: 12 },
  card: {
    width: 340,
    maxWidth: "100%",
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
    backgroundColor: D.ground,
    padding: 18,
    gap: 14,
  },
  sample: { flexDirection: "row", gap: 12 },
  name: { ...sf.semibold, fontSize: 15, lineHeight: 20, color: D.name },
  side: { ...sf.medium },
  body: { ...sf.medium, fontSize: 15, lineHeight: 21, color: D.text },
  open: { ...sf.medium, fontSize: 13, color: D.challenge, marginTop: 6 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: D.line },
  reply: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 23,
    backgroundColor: D.field,
  },
  replyOn: { borderWidth: 1, borderColor: D.challenge },
  replyText: {
    ...sf.medium,
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    color: D.soft,
  },
  source: { ...sf.medium, fontSize: 13, color: D.soft },
  wash: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 6,
    backgroundColor: D.marked,
  },
  quote: { ...sf.medium, fontSize: 17, lineHeight: 25, color: D.text },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    height: 28,
    paddingHorizontal: 10,
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: D.edge,
  },
  pillSpace: { height: 40 },
  pillText: { ...sf.medium, fontSize: 13, color: D.text },
});
