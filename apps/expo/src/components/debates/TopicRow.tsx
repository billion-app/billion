/**
 * One debate, laid out like a post in Threads: a round picture on the left, a
 * bold name with grey detail, the question as plain text, a row of symbols,
 * and a line under the picture down to the faces of who is arguing.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import type { RouterOutputs } from "~/utils/api";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { appShareUrl, shareLink } from "~/utils/share";
import { Glyph } from "../debate/glyphs";
import { D, haptic } from "../debate/kit";
import { Mascot } from "../debate/Mascot";

export type DebateTopic = RouterOutputs["debate"]["topics"][number];

const AVATAR = 36;
const FACE = 16;

export function TopicRow({ topic }: { topic: DebateTopic }) {
  const { t, language } = useAppTranslation();
  const router = useRouter();
  const measure = topic.source.kind === "measure";
  const name = measure
    ? t("debatesTab.prop", { number: topic.source.number })
    : topic.source.number;
  const detail = measure ? t("debatesTab.ballot") : t("debate.bill.question");
  const posts = topic.argumentCount + topic.replyCount;

  const open = () => {
    const to = topic.open;
    if (to.kind === "debate")
      router.push({ pathname: "/debate/[id]", params: { id: to.id } });
    else
      router.push({
        pathname: "/debate/measure/[number]/[cruxId]",
        params: {
          number: to.number,
          cruxId: to.cruxId,
          electionDate: to.electionDate,
        },
      });
  };

  // Only a stored debate has a page a friend can open.
  const debateId = topic.open.kind === "debate" ? topic.open.id : null;
  const send = () => {
    if (!debateId) return;
    haptic.tap();
    const url = appShareUrl(
      { kind: "debate", id: debateId },
      "debate",
      language,
    );
    if (url)
      void shareLink(url, topic.question, {
        content_id: debateId,
        content_type: "debate",
        surface: "debate",
      });
  };

  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={[topic.question, name, detail].join(". ")}
      testID="debate-topic"
    >
      <View style={s.rail}>
        <View style={s.avatar}>
          <Text
            style={s.number}
            numberOfLines={1}
            adjustsFontSizeToFit
            allowFontScaling={false}
          >
            {measure ? topic.source.number : "§"}
          </Text>
        </View>
        {topic.people.length ? (
          <>
            <View style={s.thread} />
            <View style={s.faces}>
              {topic.people.map((person, index) => (
                <View
                  key={person.id}
                  style={[s.face, index > 0 && s.overlapped]}
                >
                  <Mascot
                    name={person.name}
                    mascot={person.mascot}
                    size={FACE}
                  />
                </View>
              ))}
            </View>
          </>
        ) : null}
      </View>
      <View style={s.main}>
        <Text style={s.head} numberOfLines={1} maxFontSizeMultiplier={1.6}>
          <Text style={s.name}>{name}</Text>
          <Text style={s.detail}> {detail}</Text>
        </Text>
        <Text style={s.question} maxFontSizeMultiplier={1.6}>
          {topic.question}
        </Text>
        <View style={s.moves}>
          <View style={s.move}>
            <Glyph name="reply" size={20} color={D.text} />
            {posts ? (
              <Text style={s.count} maxFontSizeMultiplier={1.4}>
                {posts}
              </Text>
            ) : null}
          </View>
          {debateId ? (
            <Pressable
              onPress={send}
              style={s.move}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t("debatesTab.send")}
            >
              <Glyph name="toss" size={20} color={D.text} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  pressed: { opacity: 0.6 },
  rail: { width: AVATAR, alignItems: "center" },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    backgroundColor: D.text,
  },
  number: { color: "#000000", fontSize: 15, fontWeight: "800" },
  thread: {
    flex: 1,
    width: 2,
    borderRadius: 1,
    backgroundColor: D.thread,
    marginTop: 8,
  },
  faces: { flexDirection: "row", marginTop: 6, marginBottom: 4 },
  face: { borderRadius: FACE / 2, borderWidth: 1.5, borderColor: D.bg },
  overlapped: { marginLeft: -6 },
  main: { flex: 1, minWidth: 0 },
  head: { lineHeight: 20 },
  name: { color: D.name, fontSize: 15, fontWeight: "600" },
  detail: { color: D.muted, fontSize: 15 },
  question: { color: D.text, fontSize: 15, lineHeight: 21, marginTop: 1 },
  moves: { flexDirection: "row", marginTop: 4, marginLeft: -8 },
  move: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minWidth: 36,
    height: 36,
    paddingHorizontal: 8,
  },
  count: { color: D.muted, fontSize: 13 },
});
