/**
 * Debate previews on the home page. Both sides of a question sit next to each
 * other and are cut off at the same height, so neither gets more room and the
 * rest is read inside Trillion.
 */
import { useCallback } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { Side } from "@acme/validators";

import type { DebateTopic } from "./TopicRow";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { trpc } from "~/utils/api";
import { filed } from "../debate/Cases";
import { D, DebateSymbol, haptic, SYMBOL } from "../debate/kit";
import {
  measureSubject,
  plainTitle,
  useMeasureRecord,
} from "../debate/useMeasureSubject";
import { SubjectArt } from "../viz/SubjectArt";
import { openTopic } from "./TopicRow";

const PREVIEWS = 2;
const CARD = "#19191B";
const LINE = 20;

export function DebatesHomeRow() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const { data, refetch } = useQuery(trpc.debate.topics.queryOptions());

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  if (!data?.length) return null;

  return (
    <View style={s.section}>
      <Text
        style={s.title}
        accessibilityRole="header"
        maxFontSizeMultiplier={1.35}
      >
        {t("debatesRow.title")}
      </Text>
      {data.slice(0, PREVIEWS).map((topic) => (
        <Preview key={topic.key} topic={topic} />
      ))}
      <Pressable
        onPress={() => router.navigate("/debates")}
        style={({ pressed }) => [s.all, pressed && s.pressed]}
        accessibilityRole="button"
        testID="home-all-debates"
      >
        <Text style={s.allText} maxFontSizeMultiplier={1.5}>
          {t("debatesRow.all")}
        </Text>
        <DebateSymbol
          name={SYMBOL.chevron}
          size={13}
          weight="semibold"
          color={D.accent}
        />
      </Pressable>
    </View>
  );
}

function Preview({ topic }: { topic: DebateTopic }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const measure = topic.source.kind === "measure";
  const record = useMeasureRecord(measure ? topic.source.number : undefined);
  const title = record
    ? plainTitle(record.displayTitle ?? record.title)
    : topic.question;
  const name = measure
    ? t("debatesTab.prop", { number: topic.source.number })
    : topic.source.number;
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        openTopic(router, topic);
      }}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${title}. ${t("debatesRow.open")}`}
      testID="home-debate"
    >
      <View style={s.head}>
        <SubjectArt
          subject={measureSubject(record, topic.question)}
          seed={topic.key}
          style={s.art}
        />
        <Text style={s.name} maxFontSizeMultiplier={1.4}>
          {name}
        </Text>
      </View>
      <Text style={s.question} numberOfLines={2} maxFontSizeMultiplier={1.4}>
        {title}
      </Text>
      {record ? (
        <View style={s.sides}>
          <Crop side="yes" text={filed(record.proArguments)} />
          <Crop side="no" text={filed(record.conArguments)} />
        </View>
      ) : null}
      <View style={s.open}>
        <Text style={s.openText} maxFontSizeMultiplier={1.4}>
          {t("debatesRow.open")}
        </Text>
        <DebateSymbol name={SYMBOL.chevron} size={12} color="#000000" />
      </View>
    </Pressable>
  );
}

/** One side's words, sliced off mid-sentence under a fade. */
function Crop({ side, text }: { side: Side; text: string | null }) {
  const { t } = useAppTranslation();
  const { fontScale } = useWindowDimensions();
  const line = LINE * Math.min(fontScale, 1.4);
  return (
    <View style={s.side}>
      <Text
        style={[s.vote, { color: side === "yes" ? D.yes : D.no }]}
        maxFontSizeMultiplier={1.4}
      >
        {t(side === "yes" ? "debate.tab.yes" : "debate.tab.no")}
      </Text>
      <View style={{ height: line * 4, overflow: "hidden" }}>
        <Text style={[s.words, !text && s.none]} maxFontSizeMultiplier={1.4}>
          {text ?? t("debatesRow.empty")}
        </Text>
        {text ? (
          <LinearGradient
            colors={[`${CARD}00`, CARD]}
            style={[s.fade, { height: line * 2 }]}
            pointerEvents="none"
          />
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  section: { paddingHorizontal: 20, gap: 12 },
  title: {
    ...sf.heavy,
    marginTop: 26,
    fontSize: 26,
    letterSpacing: -0.6,
    color: P.inkOnNight,
  },
  card: { backgroundColor: CARD, borderRadius: 20, padding: 16, gap: 10 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  art: { width: 32, height: 32, borderRadius: 16, overflow: "hidden" },
  name: { color: D.name, fontSize: 15, fontWeight: "600" },
  question: { color: D.name, fontSize: 17, lineHeight: 23, fontWeight: "700" },
  sides: { flexDirection: "row", gap: 14 },
  side: { flex: 1, gap: 4 },
  vote: { fontSize: 14, fontWeight: "700" },
  words: { color: D.text, fontSize: 14, lineHeight: LINE },
  none: { color: D.muted },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0 },
  open: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  openText: { color: "#000000", fontSize: 15, fontWeight: "600" },
  all: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    minHeight: 44,
  },
  pressed: { opacity: 0.7 },
  allText: { color: D.accent, fontSize: 15, fontWeight: "600" },
});
