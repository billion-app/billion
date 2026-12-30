/**
 * Debate previews on the home page, built like the Threads block inside
 * Instagram: a row of post cards to swipe, each cut off mid-sentence so the
 * rest is read inside Trillion. The side shown alternates from card to card,
 * so neither side gets more of the row.
 */
import { useCallback } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { Side } from "@acme/validators";

import type { Author } from "../debate/ui";
import type { DebateTopic } from "./TopicRow";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { appShareUrl, shareLink } from "~/utils/share";
import { filed } from "../debate/Cases";
import { Glyph } from "../debate/glyphs";
import { D, haptic } from "../debate/kit";
import { Mascot } from "../debate/Mascot";
import { debateProblem, problemCopy } from "../debate/model/problems";
import { ArgumentIdentity } from "../debate/Post";
import { toast } from "../debate/store";
import {
  measureSubject,
  plainTitle,
  useMeasureRecord,
} from "../debate/useMeasureSubject";
import { SubjectArt } from "../viz/SubjectArt";
import { DebatesMark } from "./DebatesMark";
import { openTopic } from "./TopicRow";

const CARDS = 8;
const CARD = "#222327";
const AVATAR = 40;
const FACE = 20;
/** Billion posts the voter guide's arguments, here as inside the debate. */
const GUIDE: Author = { kind: "official", name: "", via: "", url: "" };
/** Where a post is cut. About two lines on a phone. */
const CUT = 52;

/** The start of a longer text, broken off at a word. */
const crop = (text: string) => {
  if (text.length <= CUT) return text;
  const start = text.slice(0, CUT);
  return start.slice(0, start.lastIndexOf(" "));
};

export function DebatesHomeRow() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { data, refetch } = useQuery(trpc.debate.topics.queryOptions());

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  if (!data?.length) return null;
  // Narrower than the screen, so the next card shows at the edge.
  const card = Math.min(width - 56, 420);
  const all = () => router.navigate("/debates");

  return (
    <View style={s.section}>
      <Pressable
        onPress={all}
        style={({ pressed }) => [s.header, pressed && s.pressed]}
        accessibilityRole="button"
        testID="home-all-debates"
      >
        <DebatesMark size={34} />
        <View style={s.headerWords}>
          <Text style={s.headerTitle} maxFontSizeMultiplier={1.35}>
            {t("debatesRow.title")}
          </Text>
          <View style={s.joined}>
            <View style={s.faces}>
              <Mascot name="yes" mascot="heart" size={FACE} />
              <View style={s.overlap}>
                <Mascot name="no" mascot="moon" size={FACE} />
              </View>
            </View>
            <Text style={s.count} maxFontSizeMultiplier={1.35}>
              {t("debatesRow.count", { count: data.length })}
            </Text>
          </View>
        </View>
        <Glyph name="go" size={18} color={D.muted} />
      </Pressable>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={card + 12}
        decelerationRate="fast"
        contentContainerStyle={s.row}
      >
        {data.slice(0, CARDS).map((topic, index) => (
          <Post
            key={topic.key}
            topic={topic}
            side={index % 2 === 0 ? "yes" : "no"}
            width={card}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function Post({
  topic,
  side,
  width,
}: {
  topic: DebateTopic;
  side: Side;
  width: number;
}) {
  const { t, language } = useAppTranslation();
  const router = useRouter();
  const measure = topic.source.kind === "measure";
  const record = useMeasureRecord(measure ? topic.source.number : undefined);
  const title = record
    ? plainTitle(record.displayTitle ?? record.title)
    : topic.question;
  const pro = record ? filed(record.proArguments) : null;
  const con = record ? filed(record.conArguments) : null;
  // Fall back to the other side where only one filed an argument.
  const shown = (side === "yes" ? pro : con) ? side : pro ? "yes" : "no";
  const argument = shown === "yes" ? pro : con;
  const name = measure
    ? t("debatesTab.prop", { number: topic.source.number })
    : topic.source.number;
  const open = () => {
    haptic.tap();
    openTopic(router, topic);
  };
  const queryClient = useQueryClient();
  /** A ballot question has no stored debate until it is first opened. */
  const send = async () => {
    haptic.tap();
    const to = topic.open;
    try {
      const id =
        to.kind === "debate"
          ? to.id
          : (
              await queryClient.fetchQuery(
                trpc.debate.forCrux.queryOptions({
                  number: to.number,
                  cruxId: to.cruxId,
                  electionDate: to.electionDate,
                }),
              )
            ).id;
      const url = appShareUrl({ kind: "debate", id }, "debate", language);
      if (url)
        void shareLink(url, title, {
          content_id: id,
          content_type: "debate",
          surface: "debate",
        });
    } catch (error) {
      toast.show({ message: t(problemCopy(debateProblem(error), false)) });
    }
  };
  const replies = topic.argumentCount + topic.replyCount;
  return (
    <View style={[s.card, { width }]}>
      <Pressable
        onPress={open}
        style={({ pressed }) => pressed && s.pressed}
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${title}. ${t("debatesRow.open")}`}
        testID="home-debate"
      >
        <View style={s.head}>
          {argument ? (
            <ArgumentIdentity author={GUIDE} side={shown} about={null} />
          ) : (
            <>
              <Mascot name={topic.key} size={AVATAR} />
              <Text
                style={s.name}
                numberOfLines={1}
                maxFontSizeMultiplier={1.35}
              >
                {name}
              </Text>
            </>
          )}
        </View>
        <Text style={s.text} numberOfLines={3} maxFontSizeMultiplier={1.35}>
          {/* Quoted, as the guide's words are inside the debate. */}
          {argument ? `“${crop(argument)}` : crop(title)}
          {"… "}
          <Text style={s.more}>{t("debatesRow.more")}</Text>
        </Text>
        <View style={s.picture}>
          <SubjectArt
            subject={measureSubject(record, topic.question)}
            seed={topic.key}
            style={StyleSheet.absoluteFill}
          />
          {/* Keeps the title readable over the drawing. */}
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.85)"]}
            locations={[0.45, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View style={s.caption}>
            {argument ? (
              <Text style={s.pictureName} maxFontSizeMultiplier={1.35}>
                {name}
              </Text>
            ) : null}
            <Text
              style={s.pictureTitle}
              numberOfLines={2}
              maxFontSizeMultiplier={1.35}
            >
              {title}
            </Text>
          </View>
        </View>
      </Pressable>
      <View style={s.actions}>
        <Pressable
          onPress={open}
          style={s.action}
          accessibilityRole="button"
          accessibilityLabel={t("debatesRow.open")}
        >
          <Glyph name="reply" size={22} color={D.text} />
          {replies > 0 ? <Text style={s.tally}>{replies}</Text> : null}
        </Pressable>
        {record ? (
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/proposition-detail",
                params: { number: topic.source.number },
              })
            }
            style={s.action}
            accessibilityRole="button"
            accessibilityLabel={t("debatesRow.read")}
          >
            <Glyph name="read" size={22} color={D.text} />
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => void send()}
          style={s.action}
          accessibilityRole="button"
          accessibilityLabel={t("debatesRow.share")}
        >
          <Glyph name="share" size={22} color={D.text} />
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  // Runs edge to edge, so cards can slide off the side of the screen.
  section: { marginTop: 24, gap: 14 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    minHeight: 48,
  },
  headerWords: { flex: 1, gap: 3 },
  headerTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  joined: { flexDirection: "row", alignItems: "center", gap: 6 },
  faces: { flexDirection: "row" },
  overlap: { marginLeft: -7 },
  count: { color: D.text, fontSize: 14 },
  row: { paddingHorizontal: 16, gap: 12 },
  card: {
    backgroundColor: CARD,
    borderRadius: 20,
    overflow: "hidden",
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    paddingBottom: 10,
  },
  name: { flex: 1, color: D.name, fontSize: 15, fontWeight: "600" },
  // Two lines are kept free, so every card is the same height.
  text: {
    color: D.text,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "500",
    minHeight: 54,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  more: { color: D.muted },
  picture: { height: 240, justifyContent: "flex-end" },
  caption: { padding: 16, gap: 2 },
  pictureName: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    fontWeight: "600",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowRadius: 8,
  },
  pictureTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "800",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowRadius: 8,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 28,
    paddingHorizontal: 16,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minWidth: 32,
    minHeight: 48,
  },
  tally: { color: D.text, fontSize: 15 },
  pressed: { opacity: 0.7 },
});
