/**
 * "How close to law?" told as a journey. The gold road and its medals show the
 * cleared steps from the first moment, so the page can never be read as zero;
 * only the bill moves, walking on from the last step it cleared. It shows a
 * record, never a forecast.
 */
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { Image } from "expo-image";

import type { JourneyStop } from "~/utils/law-journey";
import { ART_CAPITOL } from "~/components/digest/staticAssets";
import { accent } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { SCENE_TURNS, useSeenOnScreen } from "~/hooks/useScene";
import { DigestPalette as P, sf, stoppedColor } from "~/styles";
import { translateCardMetadata } from "~/utils/card-metadata";
import {
  distanceAtNode,
  journeyNodes,
  journeyRoad,
  LAW_NODE,
  lawJourney,
} from "~/utils/law-journey";
import {
  BillPaper,
  GoldMedal,
  InkStamp,
  MEDAL,
  PAPER,
  Socket,
  StopMedal,
} from "./journey-art";

const HEIGHT = 770;
const CAPITOL = 150;
const WALK_MS = 1400;

/** A ring that breathes, then settles, around the step the bill waits on. */
function Beacon() {
  const reduceMotion = useReducedMotion();
  const beat = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    beat.value = withSequence(
      withRepeat(
        withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }),
        SCENE_TURNS,
      ),
      // Rest as a faint ring, still marking the step.
      withTiming(0, { duration: 0 }),
      withTiming(0.25, { duration: 500 }),
    );
    return () => cancelAnimation(beat);
  }, [beat, reduceMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.85 * (1 - beat.value),
    transform: [{ scale: 0.92 + beat.value * 0.5 }],
  }));
  return <Animated.View style={[s.beacon, style]} pointerEvents="none" />;
}

export function LawJourney({
  status,
  jurisdiction,
}: {
  status: string;
  jurisdiction?: string | null;
}) {
  const { t, language } = useAppTranslation();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const { ref, seen } = useSeenOnScreen();

  const journey = useMemo(
    () => lawJourney(status, jurisdiction),
    [status, jurisdiction],
  );
  const road = useMemo(() => {
    const nodes = journeyNodes(Math.max(width, 280));
    return { nodes, ...journeyRoad(nodes) };
  }, [width]);

  const goldDistance = distanceAtNode(road.nodeDistances, journey.goldNode);
  const billDistance = distanceAtNode(road.nodeDistances, journey.billNode);

  /** 0 as the bill leaves the last cleared step, 1 where it waits. */
  const walked = useSharedValue(reduceMotion ? 1 : 0);
  const bob = useSharedValue(0);

  const play = () => {
    if (reduceMotion) {
      walked.value = 1;
      return;
    }
    walked.value = 0;
    walked.value = withDelay(
      150,
      withTiming(1, { duration: WALK_MS, easing: Easing.inOut(Easing.cubic) }),
    );
  };

  useEffect(() => {
    if (!seen || width === 0) return;
    play();
    // `play` reads only shared values and the motion preference.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- replay on first sight
  }, [seen, width, billDistance]);

  useEffect(() => {
    if (reduceMotion || journey.outcome !== "moving") return;
    bob.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
      ),
      SCENE_TURNS,
    );
    return () => cancelAnimation(bob);
  }, [bob, journey.outcome, reduceMotion]);

  const from = Math.min(goldDistance, billDistance);
  const billStyle = useAnimatedStyle(() => {
    const at = from + (billDistance - from) * walked.value;
    const x = interpolate(at, road.distances, road.xs);
    const y = interpolate(at, road.distances, road.ys);
    const sway = Math.sin(walked.value * Math.PI * 3) * (1 - walked.value) * 12;
    return {
      transform: [
        { translateX: x - PAPER.width / 2 },
        { translateY: y - PAPER.height / 2 - bob.value * 7 },
        { rotate: `${-7 + sway + bob.value * 5}deg` },
      ],
    };
  });

  /** The gold line, drawn as far as the last cleared step. */
  const gold = [goldDistance, road.length];

  const stageName = (stop: JourneyStop) => t(`homeVisual.stage.${stop.words}`);
  const stateName = (stop: JourneyStop) =>
    t(
      stop.state === "cleared"
        ? "journey.cleared"
        : stop.state === "next"
          ? "journey.next"
          : stop.state === "stopped"
            ? "journey.vetoed"
            : "journey.notYet",
    );
  const total = journey.stops.length;
  const statusText =
    translateCardMetadata(status, language, jurisdiction) ?? status;
  const lawNode = road.nodes[LAW_NODE];
  const startNode = road.nodes[0];

  return (
    <Pressable
      onPress={play}
      accessible
      accessibilityLabel={[
        statusText,
        t("homeVisual.stepsCleared", { done: journey.cleared, total }),
        ...journey.stops.map(
          (stop) => `${stageName(stop)}: ${stateName(stop)}`,
        ),
      ].join(". ")}
      testID="law-journey"
    >
      <View style={s.tally}>
        <Text style={s.count} allowFontScaling={false}>
          {journey.cleared}
        </Text>
        <View style={s.tallyCopy}>
          <Text style={s.of} maxFontSizeMultiplier={1.4}>
            {t("journey.ofSteps", { total })}
          </Text>
          <Text style={s.status} maxFontSizeMultiplier={1.4}>
            {statusText}
          </Text>
        </View>
      </View>

      <View
        ref={ref}
        collapsable={false}
        style={s.map}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {width > 0 && startNode && lawNode ? (
          <>
            <Svg width={width} height={HEIGHT} accessible={false}>
              {/* the groove pressed into the page */}
              <Path
                d={road.d}
                fill="none"
                stroke="#2C2C2C"
                strokeWidth={15}
                strokeLinecap="round"
              />
              <Path
                d={road.d}
                fill="none"
                stroke="#0B0B0D"
                strokeWidth={11}
                strokeLinecap="round"
              />
              <Path
                d={road.d}
                fill="none"
                stroke="#6B6B6B"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeDasharray="1 11"
              />
              {goldDistance > 0 ? (
                <>
                  <Path
                    d={road.d}
                    fill="none"
                    stroke={accent.deep}
                    strokeWidth={11}
                    strokeLinecap="round"
                    strokeDasharray={gold}
                  />
                  <Path
                    d={road.d}
                    fill="none"
                    stroke={accent.main}
                    strokeWidth={7.5}
                    strokeLinecap="round"
                    strokeDasharray={gold}
                  />
                  <Path
                    d={road.d}
                    fill="none"
                    stroke={accent.pale}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeDasharray={gold}
                  />
                </>
              ) : null}
              <Circle
                cx={startNode.x}
                cy={startNode.y}
                r={9}
                fill={accent.main}
              />
              <Circle
                cx={startNode.x}
                cy={startNode.y}
                r={3.5}
                fill={accent.shade}
              />
            </Svg>

            <Text
              style={[
                s.start,
                { left: startNode.x + 20, top: startNode.y - 11 },
              ]}
              maxFontSizeMultiplier={1.2}
            >
              {t("journey.introduced")}
            </Text>

            {journey.stops.map((stop, index) => {
              const node = road.nodes[index + 1];
              if (!node) return null;
              const onLeft = node.x < width / 2;
              return (
                <View
                  key={stop.id}
                  pointerEvents="none"
                  style={StyleSheet.absoluteFill}
                >
                  <View
                    style={[
                      s.medal,
                      { left: node.x - MEDAL / 2, top: node.y - MEDAL / 2 },
                    ]}
                  >
                    {stop.state === "next" ? <Beacon /> : null}
                    <Socket stage={stop.id} next={stop.state === "next"} />
                    {stop.state === "cleared" || stop.state === "stopped" ? (
                      <View style={s.over}>
                        {stop.state === "cleared" ? (
                          <GoldMedal stage={stop.id} />
                        ) : (
                          <StopMedal stage={stop.id} />
                        )}
                      </View>
                    ) : null}
                  </View>
                  <View
                    style={[
                      s.label,
                      { top: node.y - 30 },
                      onLeft
                        ? {
                            left: node.x + MEDAL / 2 + 12,
                            alignItems: "flex-start",
                          }
                        : {
                            right: width - node.x + MEDAL / 2 + 12,
                            alignItems: "flex-end",
                          },
                    ]}
                  >
                    <Text
                      style={[s.stage, stop.state === "ahead" && s.stageAhead]}
                      maxFontSizeMultiplier={1.2}
                      numberOfLines={1}
                    >
                      {stageName(stop)}
                    </Text>
                    {stop.state === "stopped" ? (
                      <InkStamp label={stateName(stop)} color={stoppedColor} />
                    ) : (
                      <Text
                        style={[
                          s.state,
                          stop.state === "cleared" && s.stateCleared,
                          stop.state === "next" && s.stateNext,
                        ]}
                        maxFontSizeMultiplier={1.2}
                        numberOfLines={1}
                      >
                        {stateName(stop)}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}

            <View
              pointerEvents="none"
              style={[
                s.law,
                { top: lawNode.y + 4, left: lawNode.x - CAPITOL / 2 },
                journey.outcome !== "enacted" && s.lawAhead,
              ]}
            >
              <Image
                source={ART_CAPITOL}
                style={s.capitol}
                contentFit="contain"
                accessibilityLabel=""
              />
            </View>
            <Text
              style={[
                s.lawName,
                { top: lawNode.y + CAPITOL + 8 },
                journey.outcome === "enacted" && s.lawReached,
              ]}
              maxFontSizeMultiplier={1.2}
            >
              {t(
                journey.outcome === "enacted"
                  ? "journey.isLaw"
                  : "journey.becomesLaw",
              )}
            </Text>

            <Animated.View pointerEvents="none" style={[s.paper, billStyle]}>
              <BillPaper
                label={t("contentType.bill")}
                faded={
                  journey.outcome === "ended" || journey.outcome === "vetoed"
                }
              />
            </Animated.View>
          </>
        ) : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tally: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 12,
  },
  count: {
    ...sf.heavy,
    minWidth: 58,
    fontSize: 96,
    lineHeight: 104,
    letterSpacing: -4,
    color: P.spark,
    fontVariant: ["tabular-nums"],
  },
  tallyCopy: { flex: 1, gap: 2 },
  of: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.5,
    color: P.inkOnNight,
  },
  status: { ...sf.semibold, fontSize: 18, lineHeight: 24, color: P.quiet },
  map: { height: HEIGHT },
  start: { ...sf.bold, position: "absolute", fontSize: 16, color: P.quiet },
  medal: { position: "absolute", width: MEDAL, height: MEDAL },
  over: { position: "absolute", top: 0, left: 0 },
  beacon: {
    position: "absolute",
    top: 0,
    left: 0,
    width: MEDAL,
    height: MEDAL,
    borderRadius: MEDAL / 2,
    borderWidth: 3,
    borderColor: P.spark,
  },
  label: { position: "absolute", maxWidth: 200, gap: 3 },
  stage: {
    ...sf.heavy,
    fontSize: 25,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: P.inkOnNight,
  },
  stageAhead: { color: "#8E8E8E" },
  state: { ...sf.semibold, fontSize: 16, color: "#7C7C7C" },
  stateCleared: { color: P.spark },
  stateNext: { color: P.inkOnNight },
  law: { position: "absolute", width: CAPITOL, height: CAPITOL },
  capitol: { width: CAPITOL, height: CAPITOL },
  lawName: {
    ...sf.heavy,
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 25,
    letterSpacing: -0.6,
    color: "#8E8E8E",
  },
  lawAhead: { opacity: 0.28 },
  lawReached: { color: P.spark },
  paper: { position: "absolute", top: 0, left: 0 },
});
